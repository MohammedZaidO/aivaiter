import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import { appendAuditLog } from '@/lib/audit';
import { createReservation, createReservationSchema } from '@/lib/services/reservations';
import { RESTAURANT_TIMEZONE } from '@/lib/timezone';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host', 'staff']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const date = searchParams.get('date');

    const conditions: string[] = [];
    const params: unknown[] = [];
    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (date) {
      params.push(date);
      conditions.push(`date = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await query(
      `SELECT * FROM reservations ${where} ORDER BY slot_start ASC, id DESC LIMIT 200`,
      params,
    );
    return NextResponse.json({ bookings: res.rows, timezone: RESTAURANT_TIMEZONE });
  } catch (err) {
    console.error('Error fetching reservations:', err);
    return NextResponse.json({ error: 'Failed to fetch reservations' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const raw = (await req.json()) as Record<string, unknown>;
    const headerKey = req.headers.get('idempotency-key') || req.headers.get('x-idempotency-key') || undefined;

    // Support both new camelCase fields and legacy field names (name, phone, guests)
    const parsed = createReservationSchema.safeParse({
      guestName: raw.guestName ?? raw.name,
      guestPhone: raw.guestPhone ?? raw.phone,
      guestEmail: raw.guestEmail ?? raw.email ?? '',
      date: raw.date,
      time: raw.time,
      partySize: raw.partySize ?? raw.guests,
      durationMinutes: raw.durationMinutes ?? 90,
      zonePreference: raw.zonePreference || undefined,
      dietaryNotes: raw.dietaryNotes || undefined,
      specialRequest: raw.specialRequest || undefined,
      idempotencyKey: raw.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reservation request.' },
        { status: 400 },
      );
    }

    const outcome = await createReservation(parsed.data);

    if (outcome.kind === 'invalid') {
      return NextResponse.json({ error: outcome.error }, { status: 400 });
    }
    if (outcome.kind === 'conflict') {
      return NextResponse.json(
        {
          error: outcome.error,
          availableSeats: outcome.availableSeats,
          maxCombinableSeats: outcome.maxCombinableSeats,
        },
        { status: 409 },
      );
    }
    if (outcome.kind === 'idempotent') {
      return NextResponse.json({
        success: true,
        idempotentReplay: true,
        booking: outcome.reservation,
      });
    }

    return NextResponse.json(
      {
        success: true,
        idempotentReplay: false,
        requiresManagerApproval: outcome.requiresManagerApproval,
        approvalCode: outcome.approvalCode ?? null,
        booking: outcome.reservation,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('Error creating reservation:', err);
    return NextResponse.json({ error: 'Failed to create reservation' }, { status: 500 });
  }
}

const patchReservationSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(['pending_approval', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show']),
});

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ['manager', 'host']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const parsed = patchReservationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }

    const currentRes = await query<{ id: number; reference: string; status: string }>(
      `SELECT id, reference, status FROM reservations WHERE id = $1`,
      [parsed.data.id],
    );
    const existing = currentRes.rows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
    }

    if (
      existing.status === 'pending_approval' &&
      parsed.data.status !== 'cancelled' &&
      parsed.data.status !== 'pending_approval'
    ) {
      return NextResponse.json(
        { error: 'Pending large-party reservations must be confirmed via manager approval (/api/approvals).' },
        { status: 403 },
      );
    }

    const res = await query<{ id: number; reference: string; status: string }>(
      `UPDATE reservations SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, reference, status`,
      [parsed.data.status, parsed.data.id],
    );

    if (parsed.data.status === 'cancelled') {
      await query(
        `UPDATE manager_approvals
         SET status = 'rejected', decided_by = $1, decision_notes = 'Reservation cancelled', decided_at = NOW()
         WHERE entity_type = 'reservation' AND entity_id = $2 AND status = 'pending'`,
        [auth.actor.email, existing.reference],
      );
    }

    await appendAuditLog({
      eventType: 'reservation.status_changed',
      actorId: auth.actor.id,
      actorRole: auth.actor.role,
      entityType: 'reservation',
      entityId: res.rows[0].reference,
      payload: { status: parsed.data.status },
    });

    return NextResponse.json({ success: true, booking: res.rows[0] });
  } catch (err) {
    console.error('Error updating reservation:', err);
    return NextResponse.json({ error: 'Failed to update reservation' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireRole(req, ['manager']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid reservation id is required.' }, { status: 400 });
    }

    const res = await query<{ reference: string }>(
      `DELETE FROM reservations WHERE id = $1 RETURNING reference`,
      [id],
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
    }

    await appendAuditLog({
      eventType: 'reservation.deleted',
      actorId: auth.actor.id,
      actorRole: auth.actor.role,
      entityType: 'reservation',
      entityId: res.rows[0].reference,
      payload: { id },
    });

    return NextResponse.json({ success: true, id, reference: res.rows[0].reference });
  } catch (err) {
    console.error('Error deleting reservation:', err);
    return NextResponse.json({ error: 'Failed to delete reservation' }, { status: 500 });
  }
}
