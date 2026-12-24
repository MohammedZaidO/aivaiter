import { NextResponse } from 'next/server';
import { authenticateStaff } from '@/lib/rbac';
import { getFloorAvailability } from '@/lib/services/reservations';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || '2026-12-24';
    const time = searchParams.get('time') || '20:00';
    const duration = Number(searchParams.get('duration') || 90);

    const floor = await getFloorAvailability(date, time, Number.isFinite(duration) ? duration : 90);
    if (!floor) {
      return NextResponse.json({ error: 'Invalid date or time format.' }, { status: 400 });
    }

    const auth = await authenticateStaff(req);
    if (!auth.ok) {
      return NextResponse.json({
        ...floor,
        tables: floor.tables.map((t) => ({
          ...t,
          reservation: null,
        })),
      });
    }
    return NextResponse.json(floor);
  } catch (err) {
    console.error('Error loading floor availability:', err);
    return NextResponse.json({ error: 'Failed to fetch floor availability' }, { status: 500 });
  }
}
