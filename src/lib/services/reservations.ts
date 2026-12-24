import crypto from 'node:crypto';
import { z } from 'zod';
import { query, withTransaction } from '../pg';
import { normalizeRestaurantSlot, RESTAURANT_TIMEZONE } from '../timezone';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';

export const createReservationSchema = z.object({
  guestName: z.string().trim().min(1).max(120),
  guestPhone: z.string().trim().min(5).max(40),
  guestEmail: z.string().trim().email().optional().or(z.literal('')),
  date: z.string().trim().min(8).max(20),
  time: z.string().trim().min(3).max(20),
  partySize: z.coerce.number().int().min(1).max(16),
  durationMinutes: z.coerce.number().int().min(30).max(240).default(90),
  zonePreference: z.enum(['main_dining', 'terrace', 'private_lounge', 'window']).optional(),
  dietaryNotes: z.string().trim().max(400).optional(),
  specialRequest: z.string().trim().max(400).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

export type CreateReservationInput = z.infer<typeof createReservationSchema>;

interface DiningTableRow {
  id: number;
  code: string;
  zone: string;
  capacity: number;
  min_party: number;
  combinable_group: string | null;
}

export interface ReservationRecord {
  id: number;
  reference: string;
  guest_name: string;
  guest_phone: string;
  guest_email: string | null;
  date: string;
  time: string;
  slot_iso: string;
  duration_minutes: number;
  party_size: number;
  table_ids: number[];
  table_codes: string[];
  allocated_seats: number;
  zone_preference: string | null;
  dietary_notes: string | null;
  special_request: string | null;
  status: string;
  approval_id: number | null;
  created_at: string;
}

export type CreateReservationOutcome =
  | { kind: 'created'; reservation: ReservationRecord; requiresManagerApproval: boolean; approvalCode?: string }
  | { kind: 'idempotent'; reservation: ReservationRecord }
  | { kind: 'conflict'; error: string; availableSeats: number; maxCombinableSeats: number }
  | { kind: 'invalid'; error: string };

/**
 * Best-fit table allocation optimizer.
 * Minimizes wasted seats while respecting zone preference and combinable groups.
 */
export function selectBestFitTables(
  freeTables: DiningTableRow[],
  partySize: number,
  zonePreference?: string,
): DiningTableRow[] | null {
  const candidates: Array<{ tables: DiningTableRow[]; seats: number; waste: number; zoneMatch: number }> = [];

  // 1. Single-table fits
  for (const t of freeTables) {
    if (t.capacity >= partySize) {
      candidates.push({
        tables: [t],
        seats: t.capacity,
        waste: t.capacity - partySize,
        zoneMatch: zonePreference && t.zone === zonePreference ? 0 : 1,
      });
    }
  }

  // 2. Combinable-group pairs & triples when single tables don't fit or a preferred zone needs combining
  const byGroup = new Map<string, DiningTableRow[]>();
  for (const t of freeTables) {
    if (t.combinable_group) {
      const list = byGroup.get(t.combinable_group) ?? [];
      list.push(t);
      byGroup.set(t.combinable_group, list);
    }
  }

  for (const groupTables of byGroup.values()) {
    const n = groupTables.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const pairSeats = groupTables[i].capacity + groupTables[j].capacity;
        if (pairSeats >= partySize) {
          candidates.push({
            tables: [groupTables[i], groupTables[j]],
            seats: pairSeats,
            waste: pairSeats - partySize,
            zoneMatch: zonePreference && groupTables[i].zone === zonePreference ? 0 : 1,
          });
        }
        for (let k = j + 1; k < n; k++) {
          const tripleSeats = pairSeats + groupTables[k].capacity;
          if (tripleSeats >= partySize) {
            candidates.push({
              tables: [groupTables[i], groupTables[j], groupTables[k]],
              seats: tripleSeats,
              waste: tripleSeats - partySize,
              zoneMatch: zonePreference && groupTables[i].zone === zonePreference ? 0 : 1,
            });
          }
        }
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    // Prefer fewer combined tables if both match zone or neither matches
    if (a.zoneMatch !== b.zoneMatch) return a.zoneMatch - b.zoneMatch;
    if (a.waste !== b.waste) return a.waste - b.waste;
    if (a.tables.length !== b.tables.length) return a.tables.length - b.tables.length;
    return a.tables[0].id - b.tables[0].id;
  });

  return candidates[0].tables;
}

function dateLockKey(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = ((hash << 5) - hash + dateStr.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) + 10_000;
}

export async function createReservation(
  input: CreateReservationInput,
  actor: { id: string; role: string } = { id: 'guest', role: 'guest' },
): Promise<CreateReservationOutcome> {
  await ensureInitialized();

  const normalized = normalizeRestaurantSlot(input.date, input.time);
  if (!normalized) {
    return {
      kind: 'invalid',
      error: `Invalid date or time format. Expected YYYY-MM-DD and HH:MM (or 12h AM/PM) in ${RESTAURANT_TIMEZONE} (+04:00).`,
    };
  }

  const key = input.idempotencyKey?.trim() || null;
  const durationMinutes = input.durationMinutes ?? 90;

  return withTransaction(async (client) => {
    // Serialize allocations for the same service date to guarantee zero double-booking under concurrency
    await client.query(`SELECT pg_advisory_xact_lock($1)`, [dateLockKey(normalized.date)]);

    if (key) {
      const existing = await client.query<ReservationRecord>(
        `SELECT * FROM reservations WHERE idempotency_key = $1 LIMIT 1`,
        [key],
      );
      if (existing.rows[0]) {
        return { kind: 'idempotent', reservation: existing.rows[0] };
      }
    }

    // Lock active tables in deterministic order
    const tablesRes = await client.query<DiningTableRow>(
      `SELECT id, code, zone, capacity, min_party, combinable_group
       FROM dining_tables
       WHERE active = TRUE
       ORDER BY id ASC
       FOR UPDATE`,
    );

    // Find reservations overlapping [slotStart, slotStart + durationMinutes)
    const overlapRes = await client.query<{ table_ids: number[] }>(
      `SELECT table_ids
       FROM reservations
       WHERE status NOT IN ('cancelled', 'no_show', 'completed')
         AND slot_start < ($1::timestamptz + make_interval(mins => $2))
         AND slot_end > $1::timestamptz`,
      [normalized.isoSlot, durationMinutes],
    );

    const occupiedTableIds = new Set<number>();
    for (const row of overlapRes.rows) {
      if (Array.isArray(row.table_ids)) {
        for (const tid of row.table_ids) occupiedTableIds.add(Number(tid));
      }
    }

    const freeTables = tablesRes.rows.filter((t) => !occupiedTableIds.has(t.id));
    const allocated = selectBestFitTables(freeTables, input.partySize, input.zonePreference);

    if (!allocated) {
      const availableSeats = freeTables.reduce((s, t) => s + t.capacity, 0);
      const maxSingle = freeTables.reduce((m, t) => Math.max(m, t.capacity), 0);
      return {
        kind: 'conflict',
        error: `No available table configuration can accommodate ${input.partySize} guests at ${normalized.isoSlot}.`,
        availableSeats,
        maxCombinableSeats: maxSingle,
      };
    }

    const tableIds = allocated.map((t) => t.id);
    const tableCodes = allocated.map((t) => t.code);
    const allocatedSeats = allocated.reduce((s, t) => s + t.capacity, 0);
    const requiresManagerApproval = input.partySize >= 9;
    const status = requiresManagerApproval ? 'pending_approval' : 'confirmed';
    const reference = `RES-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const insertRes = await client.query<ReservationRecord>(
      `INSERT INTO reservations (
        reference, guest_name, guest_phone, guest_email, date, time, slot_iso,
        slot_start, slot_end, duration_minutes, party_size,
        table_ids, table_codes, allocated_seats, zone_preference,
        dietary_notes, special_request, status, idempotency_key
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8::timestamptz, ($8::timestamptz + make_interval(mins => $9)), $9, $10,
        $11::jsonb, $12::jsonb, $13, $14,
        $15, $16, $17, $18
      )
      RETURNING *`,
      [
        reference,
        input.guestName,
        input.guestPhone,
        input.guestEmail || null,
        normalized.date,
        normalized.time,
        normalized.isoSlot,
        normalized.isoSlot,
        durationMinutes,
        input.partySize,
        JSON.stringify(tableIds),
        JSON.stringify(tableCodes),
        allocatedSeats,
        input.zonePreference ?? null,
        input.dietaryNotes ?? null,
        input.specialRequest ?? null,
        status,
        key,
      ],
    );

    const reservation = insertRes.rows[0];
    let approvalCode: string | undefined;

    if (requiresManagerApproval) {
      approvalCode = `APR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const appRes = await client.query<{ id: number }>(
        `INSERT INTO manager_approvals (approval_code, action_type, entity_type, entity_id, payload, requested_by, status)
         VALUES ($1, 'large_party_override', 'reservation', $2, $3::jsonb, $4, 'pending')
         RETURNING id`,
        [
          approvalCode,
          reservation.reference,
          JSON.stringify({
            partySize: input.partySize,
            tableCodes,
            slotIso: normalized.isoSlot,
            guestName: input.guestName,
          }),
          actor.id,
        ],
      );
      await client.query(`UPDATE reservations SET approval_id = $1 WHERE id = $2`, [
        appRes.rows[0].id,
        reservation.id,
      ]);
      reservation.approval_id = appRes.rows[0].id;
    }

    await appendAuditLog(
      {
        eventType: 'reservation.created',
        actorId: actor.id,
        actorRole: actor.role,
        entityType: 'reservation',
        entityId: reservation.reference,
        payload: {
          partySize: input.partySize,
          tableCodes,
          allocatedSeats,
          slotIso: normalized.isoSlot,
          status,
          approvalCode: approvalCode ?? null,
        },
      },
      client,
    );

    return { kind: 'created', reservation, requiresManagerApproval, approvalCode };
  });
}

export async function getFloorAvailability(date: string, time: string, durationMinutes = 90) {
  await ensureInitialized();
  const normalized = normalizeRestaurantSlot(date, time);
  if (!normalized) return null;

  const tablesRes = await query<DiningTableRow>(
    `SELECT id, code, zone, capacity, min_party, combinable_group FROM dining_tables WHERE active = TRUE ORDER BY id ASC`,
  );
  const overlapRes = await query<{ id: number; reference: string; guest_name: string; party_size: number; table_ids: number[]; status: string }>(
    `SELECT id, reference, guest_name, party_size, table_ids, status
     FROM reservations
     WHERE status NOT IN ('cancelled', 'no_show', 'completed')
       AND slot_start < ($1::timestamptz + make_interval(mins => $2))
       AND slot_end > $1::timestamptz`,
    [normalized.isoSlot, durationMinutes],
  );

  const tableToRes = new Map<number, { reference: string; guestName: string; partySize: number; status: string }>();
  for (const r of overlapRes.rows) {
    for (const tid of r.table_ids || []) {
      tableToRes.set(Number(tid), {
        reference: r.reference,
        guestName: r.guest_name,
        partySize: r.party_size,
        status: r.status,
      });
    }
  }

  const tables = tablesRes.rows.map((t) => ({
    ...t,
    occupied: tableToRes.has(t.id),
    reservation: tableToRes.get(t.id) ?? null,
  }));

  const totalSeats = tables.reduce((s, t) => s + t.capacity, 0);
  const occupiedSeats = tables.filter((t) => t.occupied).reduce((s, t) => s + t.capacity, 0);
  const seatedGuests = overlapRes.rows.reduce((s, r) => s + r.party_size, 0);

  return {
    slotIso: normalized.isoSlot,
    timezone: RESTAURANT_TIMEZONE,
    totalSeats,
    occupiedSeats,
    freeSeats: totalSeats - occupiedSeats,
    seatedGuests,
    seatUtilizationPct: totalSeats > 0 ? Number(((seatedGuests / totalSeats) * 100).toFixed(1)) : 0,
    tables,
  };
}
