import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import { decideManagerApproval } from '@/lib/services/approvals';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const res = await query(
      `SELECT * FROM manager_approvals ORDER BY (status = 'pending') DESC, created_at DESC LIMIT 100`,
    );
    return NextResponse.json({ approvals: res.rows });
  } catch (err) {
    console.error('Error fetching approvals:', err);
    return NextResponse.json({ error: 'Failed to load approvals' }, { status: 500 });
  }
}

const decideSchema = z.object({
  approvalCode: z.string().trim().min(1),
  decision: z.enum(['approved', 'rejected']),
  notes: z.string().trim().max(400).optional(),
});

export async function POST(req: Request) {
  const auth = await requireRole(req, ['manager']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const parsed = decideSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid decision payload' }, { status: 400 });
    }

    const outcome = await decideManagerApproval({
      approvalCode: parsed.data.approvalCode,
      decision: parsed.data.decision,
      notes: parsed.data.notes,
      actor: auth.actor,
    });

    if (!outcome.ok) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json({ success: true, approvalCode: outcome.approvalCode, status: outcome.status });
  } catch (err) {
    console.error('Error processing approval decision:', err);
    return NextResponse.json({ error: 'Failed to process decision' }, { status: 500 });
  }
}
