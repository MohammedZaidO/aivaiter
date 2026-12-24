import { NextResponse } from 'next/server';
import { query } from '@/lib/pg';
import { ensureInitialized } from '@/lib/seed';
import { verifyAuditChain } from '@/lib/audit';

export async function GET() {
  try {
    await ensureInitialized();
    const pgPing = await query<{ now: string }>('SELECT NOW() as now');
    const audit = await verifyAuditChain();
    return NextResponse.json({
      status: 'ok',
      database: 'postgresql-16',
      serverTime: pgPing.rows[0].now,
      auditChainValid: audit.valid,
      auditEntries: audit.checkedCount,
    });
  } catch (err) {
    console.error('Health check failed:', err);
    return NextResponse.json(
      { status: 'error', error: err instanceof Error ? err.message : 'Database unreachable' },
      { status: 503 },
    );
  }
}
