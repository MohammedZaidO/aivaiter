import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import { appendAuditLog } from '@/lib/audit';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'host', 'staff']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const res = await query(`SELECT * FROM escalations ORDER BY (status = 'open') DESC, (priority = 'high') DESC, created_at DESC LIMIT 100`);
    return NextResponse.json({ escalations: res.rows });
  } catch (err) {
    console.error('Error fetching escalations:', err);
    return NextResponse.json({ error: 'Failed to load escalations' }, { status: 500 });
  }
}

const createEscSchema = z.object({
  guestName: z.string().trim().min(1).max(120),
  contact: z.string().trim().max(80).optional(),
  category: z.enum(['allergen_safety', 'large_party', 'complaint', 'special_request', 'other']).default('special_request'),
  priority: z.enum(['high', 'normal']).default('normal'),
  bookingReference: z.string().trim().max(50).optional(),
  orderReference: z.string().trim().max(50).optional(),
  reason: z.string().trim().min(3).max(500),
});

export async function POST(req: Request) {
  try {
    await ensureInitialized();
    const parsed = createEscSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid escalation payload' }, { status: 400 });
    }
    const d = parsed.data;
    const ticketId = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const priority = d.category === 'allergen_safety' ? 'high' : d.priority;

    const res = await query(
      `INSERT INTO escalations (ticket_id, category, priority, booking_reference, order_reference, guest_name, contact, reason, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open')
       RETURNING *`,
      [ticketId, d.category, priority, d.bookingReference ?? null, d.orderReference ?? null, d.guestName, d.contact ?? null, d.reason],
    );

    await appendAuditLog({
      eventType: 'escalation.created',
      actorId: 'guest',
      actorRole: 'guest',
      entityType: 'escalation',
      entityId: ticketId,
      payload: { category: d.category, priority },
    });

    return NextResponse.json({ success: true, escalation: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('Error creating escalation:', err);
    return NextResponse.json({ error: 'Failed to create escalation' }, { status: 500 });
  }
}

const patchEscSchema = z.object({
  ticketId: z.string().trim().min(1),
  status: z.enum(['open', 'acknowledged', 'resolved']),
  resolutionNotes: z.string().trim().max(400).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ['manager', 'host', 'staff']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const parsed = patchEscSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' }, { status: 400 });
    }

    const res = await query(
      `UPDATE escalations
       SET status = $1, assigned_to = $2, resolution_notes = COALESCE($3, resolution_notes), updated_at = NOW()
       WHERE ticket_id = $4
       RETURNING *`,
      [parsed.data.status, auth.actor.name, parsed.data.resolutionNotes ?? null, parsed.data.ticketId],
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: 'Escalation ticket not found.' }, { status: 404 });
    }

    await appendAuditLog({
      eventType: 'escalation.updated',
      actorId: auth.actor.id,
      actorRole: auth.actor.role,
      entityType: 'escalation',
      entityId: parsed.data.ticketId,
      payload: { status: parsed.data.status },
    });

    return NextResponse.json({ success: true, escalation: res.rows[0] });
  } catch (err) {
    console.error('Error updating escalation:', err);
    return NextResponse.json({ error: 'Failed to update escalation' }, { status: 500 });
  }
}
