import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { db } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import { normalizeRestaurantSlot, RESTAURANT_TIMEZONE } from '@/lib/timezone';

const MAX_SLOT_CAPACITY = 20;

// GET all bookings (admin-only to protect customer PII)
export async function GET(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
        const bookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all();
    return NextResponse.json({ bookings, timezone: RESTAURANT_TIMEZONE });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
  }
}

// POST create a new booking (public guest endpoint with Asia/Dubai normalization, capacity & idempotency)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, phone, email, date, time, guests, specialRequest, idempotencyKey } = body;

    if (!name || !phone || !date || !time) {
      return NextResponse.json(
        { error: 'Missing required booking fields (name, phone, date, time).' },
        { status: 400 }
      );
    }

    const normalized = normalizeRestaurantSlot(String(date), String(time));
    if (!normalized) {
      return NextResponse.json(
        { error: 'Invalid date or time format. Expected YYYY-MM-DD and HH:MM (or 12h AM/PM) in Asia/Dubai (+04:00).' },
        { status: 400 }
      );
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_SLOT_CAPACITY) {
      return NextResponse.json(
        { error: `Guest count must be an integer between 1 and ${MAX_SLOT_CAPACITY}.` },
        { status: 400 }
      );
    }

    const headerKey = req.headers.get('idempotency-key') || req.headers.get('x-idempotency-key');
    const key = (idempotencyKey || headerKey || '').trim() || null;

        const createBookingTx = db.transaction(() => {
      if (key) {
        const existing = db
          .prepare('SELECT id, reference, status, date, time, slot_iso FROM bookings WHERE idempotency_key = ?')
          .get(key) as { id: number; reference: string; status: string; date: string; time: string; slot_iso?: string } | undefined;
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
        .get(normalized.date, normalized.time) as { total: number };

      if (slotUsage.total + guestCount > MAX_SLOT_CAPACITY) {
        return {
          kind: 'conflict' as const,
          remaining: Math.max(0, MAX_SLOT_CAPACITY - slotUsage.total),
        };
      }

      const reference = `BK${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const info = db
        .prepare(
          `INSERT INTO bookings (reference, name, phone, email, date, time, slot_iso, guests, special_request, status, idempotency_key)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`
        )
        .run(
          reference,
          String(name).trim(),
          String(phone).trim(),
          email ? String(email).trim() : null,
          normalized.date,
          normalized.time,
          normalized.isoSlot,
          guestCount,
          specialRequest ? String(specialRequest).trim() : null,
          key
        );

      return {
        kind: 'created' as const,
        booking: {
          id: info.lastInsertRowid,
          reference,
          date: normalized.date,
          time: normalized.time,
          slotIso: normalized.isoSlot,
          timezone: RESTAURANT_TIMEZONE,
          guests: guestCount,
          status: 'confirmed',
        },
      };
    });

    const outcome = createBookingTx.immediate();

    if (outcome.kind === 'idempotent') {
      return NextResponse.json({
        success: true,
        idempotentReplay: true,
        booking: outcome.existing,
      });
    }

    if (outcome.kind === 'conflict') {
      return NextResponse.json(
        {
          error: `Requested slot ${normalized.isoSlot} exceeds capacity (${MAX_SLOT_CAPACITY} guests max). Remaining seats: ${outcome.remaining}.`,
          remainingCapacity: outcome.remaining,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: true, idempotentReplay: false, booking: outcome.booking },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating booking:', error);
    return NextResponse.json({ error: 'Failed to create booking' }, { status: 500 });
  }
}

// PATCH update booking status (admin-only)
export async function PATCH(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const { id, status } = body;
    if (!id || !status) {
      return NextResponse.json({ error: 'Booking id and status are required' }, { status: 400 });
    }
        db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id);
    return NextResponse.json({ success: true, id, status });
  } catch (error) {
    console.error('Error updating booking:', error);
    return NextResponse.json({ error: 'Failed to update booking' }, { status: 500 });
  }
}

// DELETE booking (admin-only)
export async function DELETE(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Booking id is required' }, { status: 400 });
    }
        db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error deleting booking:', error);
    return NextResponse.json({ error: 'Failed to delete booking' }, { status: 500 });
  }
}
