import crypto from 'node:crypto';
import type { PoolClient } from 'pg';
import { query, withTransaction } from './pg';

export interface AuditEntryInput {
  eventType: string;
  actorId: string;
  actorRole: string;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
}

const GENESIS_HASH = '0'.repeat(64);

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

function computeHash(prevHash: string, input: AuditEntryInput, payloadJson: string): string {
  const h = crypto.createHash('sha256');
  h.update(
    [
      prevHash,
      input.eventType,
      input.actorId,
      input.actorRole,
      input.entityType,
      input.entityId,
      payloadJson,
    ].join('|'),
  );
  return h.digest('hex');
}

export async function appendAuditLog(
  input: AuditEntryInput,
  existingClient?: PoolClient,
): Promise<{ id: string; entryHash: string }> {
  const run = async (client: PoolClient) => {
    // Advisory lock serializes hash-chain appends so concurrent transactions never fork the chain
    await client.query(`SELECT pg_advisory_xact_lock(77112026)`);
    const prev = await client.query<{ entry_hash: string }>(
      `SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1`,
    );
    const prevHash = prev.rows[0]?.entry_hash ?? GENESIS_HASH;
    const payloadObj = input.payload ?? {};
    const payloadJson = canonicalJson(payloadObj);
    const entryHash = computeHash(prevHash, input, payloadJson);

    const res = await client.query<{ id: string }>(
      `INSERT INTO audit_logs (event_type, actor_id, actor_role, entity_type, entity_id, payload, prev_hash, entry_hash)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
       RETURNING id`,
      [
        input.eventType,
        input.actorId,
        input.actorRole,
        input.entityType,
        input.entityId,
        payloadJson,
        prevHash,
        entryHash,
      ],
    );
    return { id: res.rows[0].id, entryHash };
  };

  if (existingClient) {
    return run(existingClient);
  }
  return withTransaction(run);
}

export async function verifyAuditChain(): Promise<{
  valid: boolean;
  checkedCount: number;
  brokenAtId: string | null;
}> {
  const res = await query<{
    id: string;
    event_type: string;
    actor_id: string;
    actor_role: string;
    entity_type: string;
    entity_id: string;
    payload: Record<string, unknown>;
    prev_hash: string;
    entry_hash: string;
  }>(`SELECT id, event_type, actor_id, actor_role, entity_type, entity_id, payload, prev_hash, entry_hash FROM audit_logs ORDER BY id ASC`);

  let expectedPrev = GENESIS_HASH;
  for (const row of res.rows) {
    if (row.prev_hash !== expectedPrev) {
      return { valid: false, checkedCount: res.rows.length, brokenAtId: row.id };
    }
    const recomputed = computeHash(
      row.prev_hash,
      {
        eventType: row.event_type,
        actorId: row.actor_id,
        actorRole: row.actor_role,
        entityType: row.entity_type,
        entityId: row.entity_id,
      },
      canonicalJson(row.payload ?? {}),
    );
    if (recomputed !== row.entry_hash) {
      return { valid: false, checkedCount: res.rows.length, brokenAtId: row.id };
    }
    expectedPrev = row.entry_hash;
  }

  return { valid: true, checkedCount: res.rows.length, brokenAtId: null };
}
