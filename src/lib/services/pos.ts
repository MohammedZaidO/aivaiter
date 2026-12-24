import { withTransaction } from '../pg';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';

export interface PosProcessSummary {
  processed: number;
  delivered: number;
  retrying: number;
  deadLettered: number;
}

/**
 * Simulated POS outbox worker using SELECT ... FOR UPDATE SKIP LOCKED.
 * Supports deterministic failure injection (`forceFail`) to verify retry & dead-letter recovery.
 */
export async function processPosOutbox(opts?: {
  limit?: number;
  forceFail?: boolean;
  actorId?: string;
}): Promise<PosProcessSummary> {
  await ensureInitialized();
  const limit = opts?.limit ?? 20;
  const forceFail = opts?.forceFail ?? false;
  const actorId = opts?.actorId ?? 'pos-worker';

  return withTransaction(async (client) => {
    const res = await client.query<{
      id: number;
      event_id: string;
      event_type: string;
      order_id: number | null;
      attempts: number;
      max_attempts: number;
    }>(
      `SELECT id, event_id, event_type, order_id, attempts, max_attempts
       FROM pos_outbox
       WHERE status IN ('pending', 'retrying')
       ORDER BY id ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED`,
      [limit],
    );

    let delivered = 0;
    let retrying = 0;
    let deadLettered = 0;

    for (const row of res.rows) {
      const nextAttempts = row.attempts + 1;
      if (forceFail) {
        const isDead = nextAttempts >= row.max_attempts;
        const nextStatus = isDead ? 'dead_letter' : 'retrying';
        await client.query(
          `UPDATE pos_outbox
           SET status = $1, attempts = $2, last_error = 'Simulated POS gateway timeout (HTTP 504)',
               next_retry_at = CASE WHEN $1 = 'retrying' THEN NOW() + INTERVAL '30 seconds' ELSE NULL END
           WHERE id = $3`,
          [nextStatus, nextAttempts, row.id],
        );
        if (row.order_id) {
          await client.query(`UPDATE orders SET pos_sync_status = $1, updated_at = NOW() WHERE id = $2`, [
            nextStatus,
            row.order_id,
          ]);
        }
        if (isDead) deadLettered++;
        else retrying++;
      } else {
        await client.query(
          `UPDATE pos_outbox
           SET status = 'delivered', attempts = $1, last_error = NULL, delivered_at = NOW()
           WHERE id = $2`,
          [nextAttempts, row.id],
        );
        if (row.order_id) {
          await client.query(`UPDATE orders SET pos_sync_status = 'delivered', updated_at = NOW() WHERE id = $1`, [
            row.order_id,
          ]);
        }
        delivered++;
      }

      await appendAuditLog(
        {
          eventType: forceFail ? 'pos.delivery_failed' : 'pos.delivered',
          actorId,
          actorRole: 'system',
          entityType: 'pos_outbox',
          entityId: row.event_id,
          payload: { attempts: nextAttempts, forceFail },
        },
        client,
      );
    }

    return {
      processed: res.rows.length,
      delivered,
      retrying,
      deadLettered,
    };
  });
}

export async function replayPosDeadLetter(
  eventId: string,
  actor: { id: string; role: string },
): Promise<{ ok: true; eventId: string } | { ok: false; status: number; error: string }> {
  await ensureInitialized();

  return withTransaction(async (client) => {
    const res = await client.query<{ id: number; order_id: number | null; status: string }>(
      `SELECT id, order_id, status FROM pos_outbox WHERE event_id = $1 FOR UPDATE`,
      [eventId],
    );
    const row = res.rows[0];
    if (!row) {
      return { ok: false, status: 404, error: `POS event ${eventId} not found.` };
    }

    await client.query(
      `UPDATE pos_outbox
       SET status = 'delivered', attempts = attempts + 1, last_error = NULL, delivered_at = NOW()
       WHERE id = $1`,
      [row.id],
    );
    if (row.order_id) {
      await client.query(`UPDATE orders SET pos_sync_status = 'delivered', updated_at = NOW() WHERE id = $1`, [
        row.order_id,
      ]);
    }

    await appendAuditLog(
      {
        eventType: 'pos.dead_letter_replayed',
        actorId: actor.id,
        actorRole: actor.role,
        entityType: 'pos_outbox',
        entityId: eventId,
        payload: { previousStatus: row.status },
      },
      client,
    );

    return { ok: true, eventId };
  });
}
