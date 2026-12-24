import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import { processPosOutbox, replayPosDeadLetter } from '@/lib/services/pos';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const res = await query(`SELECT * FROM pos_outbox ORDER BY id DESC LIMIT 100`);
    return NextResponse.json({ events: res.rows });
  } catch (err) {
    console.error('Error fetching POS outbox:', err);
    return NextResponse.json({ error: 'Failed to load POS outbox' }, { status: 500 });
  }
}

const posActionSchema = z.object({
  action: z.enum(['dispatch', 'simulate_failure', 'replay']),
  eventId: z.string().trim().optional(),
});

export async function POST(req: Request) {
  const auth = await requireRole(req, ['manager']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const parsed = posActionSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid POS action' }, { status: 400 });
    }

    if (parsed.data.action === 'replay') {
      if (!parsed.data.eventId) {
        return NextResponse.json({ error: 'eventId is required for replay.' }, { status: 400 });
      }
      const outcome = await replayPosDeadLetter(parsed.data.eventId, auth.actor);
      if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
      return NextResponse.json({ success: true, eventId: outcome.eventId });
    }

    const summary = await processPosOutbox({
      forceFail: parsed.data.action === 'simulate_failure',
      actorId: auth.actor.id,
    });
    return NextResponse.json({ success: true, summary });
  } catch (err) {
    console.error('Error executing POS action:', err);
    return NextResponse.json({ error: 'Failed to execute POS action' }, { status: 500 });
  }
}
