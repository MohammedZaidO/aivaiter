import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/rbac';
import { computeDemandForecast } from '@/lib/services/forecasting';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const forecast = await computeDemandForecast();
    return NextResponse.json(forecast);
  } catch (err) {
    console.error('Error computing demand forecast:', err);
    return NextResponse.json({ error: 'Failed to compute forecast' }, { status: 500 });
  }
}
