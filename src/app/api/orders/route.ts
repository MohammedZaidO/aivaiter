import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { authenticateStaff, requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import {
  createOrderSchema,
  createValidatedOrder,
  transitionOrderStatus,
} from '@/lib/services/orders';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen', 'host', 'staff']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const ordersRes = await query<{
      id: number;
      reference: string;
      table_code: string | null;
      guest_name: string | null;
      subtotal_fils: number;
      tax_fils: number;
      discount_fils: number;
      total_fils: number;
      status: string;
      pos_sync_status: string;
      created_at: string;
    }>(
      `SELECT id, reference, table_code, guest_name, subtotal_fils, tax_fils, discount_fils, total_fils, status, pos_sync_status, created_at
       FROM orders
       ${status && status !== 'all' ? 'WHERE status = $1' : ''}
       ORDER BY created_at DESC
       LIMIT 100`,
      status && status !== 'all' ? [status] : [],
    );

    const orderIds = ordersRes.rows.map((o) => o.id);
    const itemsRes =
      orderIds.length > 0
        ? await query<{
            order_id: number;
            item_name: string;
            quantity: number;
            unit_price_fils: number;
            line_total_fils: number;
            dietary_note: string | null;
          }>(
            `SELECT order_id, item_name, quantity, unit_price_fils, line_total_fils, dietary_note
             FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id ASC`,
            [orderIds],
          )
        : { rows: [] };

    const itemsByOrder = new Map<number, typeof itemsRes.rows>();
    for (const item of itemsRes.rows) {
      const arr = itemsByOrder.get(item.order_id) ?? [];
      arr.push(item);
      itemsByOrder.set(item.order_id, arr);
    }

    const orders = ordersRes.rows.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) ?? [],
    }));

    return NextResponse.json({ orders });
  } catch (err) {
    console.error('Error fetching orders:', err);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const raw = (await req.json()) as Record<string, unknown>;
    const headerKey = req.headers.get('idempotency-key') || req.headers.get('x-idempotency-key') || undefined;

    const parsed = createOrderSchema.safeParse({
      ...raw,
      idempotencyKey: raw.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid order payload.' },
        { status: 400 },
      );
    }

    if ((parsed.data.discountFils ?? 0) > 0) {
      const auth = await authenticateStaff(req);
      if (!auth.ok || auth.actor.role !== 'manager') {
        return NextResponse.json(
          { error: 'Manager authorization is required to apply order discounts.' },
          { status: 403 },
        );
      }
    }

    const outcome = await createValidatedOrder(parsed.data);

    if (outcome.kind === 'invalid_items') {
      return NextResponse.json(
        { error: outcome.error, invalidSkus: outcome.invalidSkus },
        { status: 400 },
      );
    }
    if (outcome.kind === 'insufficient_inventory') {
      return NextResponse.json(
        { error: outcome.error, shortages: outcome.shortages },
        { status: 409 },
      );
    }
    if (outcome.kind === 'idempotent') {
      return NextResponse.json({
        success: true,
        idempotentReplay: true,
        order: outcome.order,
      });
    }

    return NextResponse.json(
      {
        success: true,
        idempotentReplay: false,
        order: outcome.order,
        posEventId: outcome.posEventId,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('Error creating order:', err);
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
  }
}

const patchOrderSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(['accepted', 'preparing', 'ready', 'served', 'cancelled', 'voided']),
  notes: z.string().trim().max(300).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const parsed = patchOrderSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }

    const outcome = await transitionOrderStatus(
      parsed.data.id,
      parsed.data.status,
      auth.actor,
      parsed.data.notes,
    );
    if (!outcome.ok) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    return NextResponse.json({ success: true, id: parsed.data.id, status: outcome.status });
  } catch (err) {
    console.error('Error updating order status:', err);
    return NextResponse.json({ error: 'Failed to update order status' }, { status: 500 });
  }
}
