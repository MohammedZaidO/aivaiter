import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { db } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';

const VALID_STATUSES = new Set(['queued_local_demo', 'acknowledged', 'resolved']);

export async function GET(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
        const rows = db.prepare('SELECT * FROM escalations ORDER BY created_at DESC').all();
    return NextResponse.json({ escalations: rows });
  } catch (err) {
    console.error('Error fetching escalations:', err);
    return NextResponse.json({ error: 'Failed to load escalations' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const guestName = String(body.guestName || body.name || '').trim();
    const contact = String(body.contact || body.phone || '').trim();
    const reason = String(body.reason || '').trim();
    const bookingRef = body.bookingReference ? String(body.bookingReference).trim() : null;

    if (!guestName || !reason) {
      return NextResponse.json({ error: 'guestName and reason are required.' }, { status: 400 });
    }

    const ticketId = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        db.prepare(
      `INSERT INTO escalations (ticket_id, booking_reference, guest_name, contact, reason, status)
       VALUES (?, ?, ?, ?, ?, 'queued_local_demo')`
    ).run(ticketId, bookingRef, guestName, contact || null, reason);

    return NextResponse.json(
      {
        ticketId,
        status: 'queued_local_demo',
        notice:
          'Escalation recorded in the local SQLite prototype queue. No real restaurant staff member has been contacted because no external messaging integration is configured.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Error creating escalation:', err);
    return NextResponse.json({ error: 'Failed to create escalation' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const ticketId = String(body.ticketId || '').trim();
    const status = String(body.status || '').trim();
    if (!ticketId || !VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Valid ticketId and status are required.' }, { status: 400 });
    }
        const info = db.prepare('UPDATE escalations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?').run(status, ticketId);
    if (info.changes === 0) {
      return NextResponse.json({ error: 'Escalation ticket not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ticketId, status });
  } catch (err) {
    console.error('Error updating escalation:', err);
    return NextResponse.json({ error: 'Failed to update escalation' }, { status: 500 });
  }
}
