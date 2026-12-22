import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

const MAX_SLOT_CAPACITY = 20;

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

// POST create new booking (transactional conflict check + optional idempotencyKey)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, phone, email, date, time, guests, specialRequest, idempotencyKey } = body;

    if (!name || !phone || !date || !time || guests === undefined || guests === null) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_SLOT_CAPACITY) {
      return NextResponse.json(
        { error: `Guests must be an integer between 1 and ${MAX_SLOT_CAPACITY}` },
        { status: 400 }
      );
    }

    const key = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim() : null;

    const createBookingTx = db.transaction(() => {
      if (key) {
        const existing = db
          .prepare('SELECT id, reference, status FROM bookings WHERE idempotency_key = ?')
          .get(key) as { id: number; reference: string; status: string } | undefined;
        if (existing) {
          return { kind: 'idempotent' as const, existing };
        }
      }

      const slotUsage = db
        .prepare(
          `SELECT COALESCE(SUM(guests), 0) as total
           FROM bookings
           WHERE date = ? AND time = ? AND status != 'cancelled'`
        )
        .get(date, time) as { total: number };

      if (slotUsage.total + guestCount > MAX_SLOT_CAPACITY) {
        return {
          kind: 'conflict' as const,
          remaining: Math.max(0, MAX_SLOT_CAPACITY - slotUsage.total),
        };
      }

      const reference = `BK${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const result = db
        .prepare(
          `INSERT INTO bookings (reference, name, phone, email, date, time, guests, special_request, status, idempotency_key)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          reference,
          String(name).trim(),
          String(phone).trim(),
          email || null,
          String(date).trim(),
          String(time).trim(),
          guestCount,
          specialRequest || null,
          'pending',
          key
        );

      return { kind: 'created' as const, reference, bookingId: result.lastInsertRowid };
    });

    const outcome = createBookingTx();

    if (outcome.kind === 'idempotent') {
      return NextResponse.json({
        success: true,
        idempotent: true,
        reference: outcome.existing.reference,
        bookingId: outcome.existing.id,
      });
    }

    if (outcome.kind === 'conflict') {
      return NextResponse.json(
        {
          error: 'Requested time slot exceeds capacity',
          remainingSeats: outcome.remaining,
          maxSlotCapacity: MAX_SLOT_CAPACITY,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      idempotent: false,
      reference: outcome.reference,
      bookingId: outcome.bookingId,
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
