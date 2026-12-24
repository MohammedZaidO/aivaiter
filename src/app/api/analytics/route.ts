import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/rbac';
import { getOperationalAnalytics } from '@/lib/services/analytics';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const analytics = await getOperationalAnalytics();
    return NextResponse.json(analytics);
  } catch (err) {
    console.error('Error loading analytics:', err);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
