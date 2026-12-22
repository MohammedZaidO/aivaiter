import { NextResponse } from 'next/server';
import { resetDemo } from '@/lib/db';

export async function POST() {
  try {
    resetDemo();
    return NextResponse.json({ success: true, message: 'Demo data reset to seed state' });
  } catch (error) {
    console.error('Error resetting demo:', error);
    return NextResponse.json({ error: 'Failed to reset demo' }, { status: 500 });
  }
}
