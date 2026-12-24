import { NextResponse } from 'next/server';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const { searchParams } = new URL(req.url);
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 50)));
    const res = await query(
      `SELECT id, event_type, actor_id, actor_role, entity_type, entity_id, payload, created_at
       FROM audit_logs
       ORDER BY id DESC
       LIMIT $1`,
      [limit],
    );
    return NextResponse.json({ events: res.rows });
  } catch (err) {
    console.error('Error fetching events:', err);
    return NextResponse.json({ error: 'Failed to load events' }, { status: 500 });
  }
}
