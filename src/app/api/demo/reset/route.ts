import { NextResponse } from 'next/server';
import { resetDemo } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';

export async function POST(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    resetDemo();
    return NextResponse.json({ ok: true, message: 'Demo database reset to initial state.' });
  } catch (error) {
    console.error('Demo reset failed:', error);
    return NextResponse.json({ error: 'Failed to reset demo database' }, { status: 500 });
  }
}
