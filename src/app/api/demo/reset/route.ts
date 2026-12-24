import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/rbac';
import { initSchemaAndSeed } from '@/lib/seed';

export async function POST(req: Request) {
  const auth = await requireRole(req, ['manager']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await initSchemaAndSeed(true);
    return NextResponse.json({
      success: true,
      message: 'Synthetic hospitality dataset reset to clean seed state (including escalations, approvals, POS outbox, and audit chain).',
    });
  } catch (err) {
    console.error('Demo reset failed:', err);
    return NextResponse.json({ error: 'Failed to reset demo data' }, { status: 500 });
  }
}
