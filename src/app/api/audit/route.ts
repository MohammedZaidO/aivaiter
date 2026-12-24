import { NextResponse } from 'next/server';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { verifyAuditChain } from '@/lib/audit';
import { ensureInitialized } from '@/lib/seed';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const [logsRes, chain] = await Promise.all([
      query(
        `SELECT id, event_type, actor_id, actor_role, entity_type, entity_id, payload, prev_hash, entry_hash, created_at
         FROM audit_logs
         ORDER BY id DESC
         LIMIT 100`,
      ),
      verifyAuditChain(),
    ]);
    return NextResponse.json({ chain, logs: logsRes.rows });
  } catch (err) {
    console.error('Error loading audit logs:', err);
    return NextResponse.json({ error: 'Failed to load audit logs' }, { status: 500 });
  }
}
