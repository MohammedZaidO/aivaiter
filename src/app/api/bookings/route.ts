import { NextResponse } from 'next/server';
import { db, resetDemo } from '@/lib/db';

// GET all bookings
export async function GET() {
  try {
    const bookings = db.prepare(`
      SELECT * FROM bookings 
      ORDER BY created_at DESC
    `).all();
    
    return NextResponse.json({ bookings });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
  }
}

// POST create new booking
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, phone, email, date, time, guests, specialRequest } = body;

    // Validate required fields
    if (!name || !phone || !date || !time || !guests) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Generate reference number
    const reference = `BK${String(Date.now()).slice(-6)}`;

    const result = db.prepare(`
      INSERT INTO bookings (reference, name, phone, email, date, time, guests, special_request, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(reference, name, phone, email || null, date, time, guests, specialRequest || null, 'pending');

    return NextResponse.json({ 
      success: true, 
      reference,
      bookingId: result.lastInsertRowid 
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    return NextResponse.json({ error: 'Failed to create booking' }, { status: 500 });
  }
}

// PATCH update booking status
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json({ error: 'Missing id or status' }, { status: 400 });
    }

    db.prepare(`
      UPDATE bookings 
      SET status = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(status, id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating booking:', error);
    return NextResponse.json({ error: 'Failed to update booking' }, { status: 500 });
  }
}

// DELETE booking
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    db.prepare('DELETE FROM bookings WHERE id = ?').run(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting booking:', error);
    return NextResponse.json({ error: 'Failed to delete booking' }, { status: 500 });
  }
}
