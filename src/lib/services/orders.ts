import crypto from 'node:crypto';
import { z } from 'zod';
import { withTransaction } from '../pg';
import { computeVatFils } from '../money';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';

export const createOrderSchema = z.object({
  tableCode: z.string().trim().max(20).optional(),
  reservationRef: z.string().trim().max(40).optional(),
  guestName: z.string().trim().max(120).optional(),
  discountFils: z.coerce.number().int().min(0).max(500_000).default(0),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(1).max(60),
        quantity: z.coerce.number().int().min(1).max(50),
        dietaryNote: z.string().trim().max(200).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const VALID_ORDER_TRANSITIONS: Record<string, string[]> = {
  new: ['accepted', 'cancelled', 'voided'],
  accepted: ['preparing', 'cancelled', 'voided'],
  preparing: ['ready', 'voided'],
  ready: ['served', 'voided'],
  served: ['voided'],
  cancelled: [],
  voided: [],
};

export interface OrderSummary {
  id: number;
  reference: string;
  table_code: string | null;
  subtotal_fils: number;
  tax_fils: number;
  discount_fils: number;
  total_fils: number;
  status: string;
  pos_sync_status: string;
  created_at: string;
}

export type CreateOrderOutcome =
  | { kind: 'created'; order: OrderSummary; posEventId: string }
  | { kind: 'idempotent'; order: OrderSummary }
  | { kind: 'invalid_items'; error: string; invalidSkus: string[] }
  | { kind: 'insufficient_inventory'; error: string; shortages: Array<{ sku: string; name: string; required: number; available: number; unit: string }> };

export async function createValidatedOrder(
  input: CreateOrderInput,
  actor: { id: string; role: string; name?: string } = { id: 'guest', role: 'guest', name: 'Guest' },
): Promise<CreateOrderOutcome> {
  await ensureInitialized();
  const key = input.idempotencyKey?.trim() || null;

  return withTransaction(async (client) => {
    if (key) {
      const existing = await client.query<OrderSummary>(
        `SELECT id, reference, table_code, subtotal_fils, tax_fils, discount_fils, total_fils, status, pos_sync_status, created_at
         FROM orders WHERE idempotency_key = $1 LIMIT 1`,
        [key],
      );
      if (existing.rows[0]) {
        return { kind: 'idempotent', order: existing.rows[0] };
      }
    }

    // Merge duplicate SKUs in request
    const qtyBySku = new Map<string, { quantity: number; dietaryNote?: string }>();
    for (const item of input.items) {
      const cur = qtyBySku.get(item.sku);
      qtyBySku.set(item.sku, {
        quantity: (cur?.quantity ?? 0) + item.quantity,
        dietaryNote: item.dietaryNote || cur?.dietaryNote,
      });
    }

    const skus = [...qtyBySku.keys()];
    const menuRes = await client.query<{
      id: number;
      sku: string;
      name: string;
      price_fils: number;
      available: boolean;
    }>(
      `SELECT id, sku, name, price_fils, available FROM menu_items WHERE sku = ANY($1::text[])`,
      [skus],
    );

    const menuBySku = new Map(menuRes.rows.map((m) => [m.sku, m]));
    const invalidSkus = skus.filter((s) => !menuBySku.has(s) || !menuBySku.get(s)!.available);
    if (invalidSkus.length > 0) {
      return {
        kind: 'invalid_items',
        error: `One or more requested menu items are unknown or currently unavailable: ${invalidSkus.join(', ')}`,
        invalidSkus,
      };
    }

    // Compute exact ingredient requirements across all menu items in this order
    const menuIds = menuRes.rows.map((m) => m.id);
    const recipeRes = await client.query<{
      menu_item_id: number;
      inventory_item_id: number;
      qty_per_serving: string;
    }>(
      `SELECT menu_item_id, inventory_item_id, qty_per_serving
       FROM recipe_ingredients
       WHERE menu_item_id = ANY($1::int[])`,
      [menuIds],
    );

    const requiredByInvId = new Map<number, number>();
    for (const row of recipeRes.rows) {
      const menuItem = menuRes.rows.find((m) => m.id === row.menu_item_id)!;
      const orderQty = qtyBySku.get(menuItem.sku)!.quantity;
      const needed = Number(row.qty_per_serving) * orderQty;
      requiredByInvId.set(row.inventory_item_id, (requiredByInvId.get(row.inventory_item_id) ?? 0) + needed);
    }

    // Lock inventory rows in deterministic ID order to prevent deadlocks
    const invIds = [...requiredByInvId.keys()].sort((a, b) => a - b);
    if (invIds.length > 0) {
      const invRes = await client.query<{
        id: number;
        sku: string;
        name: string;
        unit: string;
        stock_qty: string;
      }>(
        `SELECT id, sku, name, unit, stock_qty
         FROM inventory_items
         WHERE id = ANY($1::int[])
         ORDER BY id ASC
         FOR UPDATE`,
        [invIds],
      );

      const shortages: Array<{ sku: string; name: string; required: number; available: number; unit: string }> = [];
      for (const inv of invRes.rows) {
        const reqQty = Number((requiredByInvId.get(inv.id) ?? 0).toFixed(3));
        const availQty = Number(inv.stock_qty);
        if (availQty < reqQty) {
          shortages.push({
            sku: inv.sku,
            name: inv.name,
            required: reqQty,
            available: availQty,
            unit: inv.unit,
          });
        }
      }

      if (shortages.length > 0) {
        return {
          kind: 'insufficient_inventory',
          error: `Insufficient inventory for order: ${shortages.map((s) => `${s.name} (need ${s.required} ${s.unit}, have ${s.available})`).join('; ')}`,
          shortages,
        };
      }

      // Atomically decrement inventory
      for (const inv of invRes.rows) {
        const reqQty = Number((requiredByInvId.get(inv.id) ?? 0).toFixed(3));
        await client.query(
          `UPDATE inventory_items SET stock_qty = stock_qty - $1, updated_at = NOW() WHERE id = $2`,
          [reqQty, inv.id],
        );
      }
    }

    // Server-side integer fils calculation (never trust client total)
    let subtotalFils = 0;
    const lineItems = skus.map((sku) => {
      const menu = menuBySku.get(sku)!;
      const req = qtyBySku.get(sku)!;
      const lineTotalFils = menu.price_fils * req.quantity;
      subtotalFils += lineTotalFils;
      return {
        menuItemId: menu.id,
        itemName: menu.name,
        quantity: req.quantity,
        unitPriceFils: menu.price_fils,
        lineTotalFils,
        dietaryNote: req.dietaryNote ?? null,
      };
    });

    const discountFils = Math.min(input.discountFils, subtotalFils);
    const taxFils = computeVatFils(subtotalFils, discountFils);
    const totalFils = subtotalFils - discountFils + taxFils;
    const reference = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const orderRes = await client.query<OrderSummary>(
      `INSERT INTO orders (reference, table_code, reservation_ref, guest_name, subtotal_fils, tax_fils, discount_fils, total_fils, status, idempotency_key, pos_sync_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'new', $9, 'pending')
       RETURNING id, reference, table_code, subtotal_fils, tax_fils, discount_fils, total_fils, status, pos_sync_status, created_at`,
      [
        reference,
        input.tableCode ?? null,
        input.reservationRef ?? null,
        input.guestName ?? null,
        subtotalFils,
        taxFils,
        discountFils,
        totalFils,
        key,
      ],
    );

    const order = orderRes.rows[0];

    for (const line of lineItems) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price_fils, line_total_fils, dietary_note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [order.id, line.menuItemId, line.itemName, line.quantity, line.unitPriceFils, line.lineTotalFils, line.dietaryNote],
      );
    }

    for (const [invId, reqQty] of requiredByInvId.entries()) {
      await client.query(
        `INSERT INTO inventory_transactions (inventory_item_id, delta_qty, reason, order_id, actor_name)
         VALUES ($1, $2, 'order_deduction', $3, $4)`,
        [invId, -Number(reqQty.toFixed(3)), order.id, actor.name || actor.id],
      );
    }

    await client.query(
      `INSERT INTO order_status_history (order_id, status, actor_role, actor_name, notes)
       VALUES ($1, 'new', $2, $3, 'Order validated and inventory reserved')`,
      [order.id, actor.role, actor.name || actor.id],
    );

    // Enqueue simulated POS outbox event
    const posEventId = `POS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    await client.query(
      `INSERT INTO pos_outbox (event_id, event_type, order_id, payload, status)
       VALUES ($1, 'order.created', $2, $3::jsonb, 'pending')`,
      [
        posEventId,
        order.id,
        JSON.stringify({
          reference: order.reference,
          tableCode: order.table_code,
          totalFils: order.total_fils,
          items: lineItems.map((l) => ({ name: l.itemName, qty: l.quantity, lineTotalFils: l.lineTotalFils })),
        }),
      ],
    );

    await appendAuditLog(
      {
        eventType: 'order.created',
        actorId: actor.id,
        actorRole: actor.role,
        entityType: 'order',
        entityId: order.reference,
        payload: {
          subtotalFils,
          taxFils,
          discountFils,
          totalFils,
          itemCount: lineItems.length,
          posEventId,
        },
      },
      client,
    );

    return { kind: 'created', order, posEventId };
  });
}

export async function transitionOrderStatus(
  orderId: number,
  nextStatus: string,
  actor: { id: string; role: string; name?: string },
  notes?: string,
): Promise<{ ok: true; status: string; restocked: boolean } | { ok: false; status: number; error: string }> {
  await ensureInitialized();
  const actorName = actor.name || actor.id;

  return withTransaction(async (client) => {
    const res = await client.query<{ id: number; reference: string; status: string }>(
      `SELECT id, reference, status FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId],
    );
    const order = res.rows[0];
    if (!order) {
      return { ok: false, status: 404, error: 'Order not found.' };
    }

    const allowed = VALID_ORDER_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      return {
        ok: false,
        status: 409,
        error: `Cannot transition order ${order.reference} from '${order.status}' to '${nextStatus}'. Allowed: ${allowed.join(', ') || 'none'}.`,
      };
    }

    // Restock ingredients if cancelled/voided before kitchen started preparing
    let restocked = false;
    if ((nextStatus === 'cancelled' || nextStatus === 'voided') && (order.status === 'new' || order.status === 'accepted')) {
      const txns = await client.query<{ inventory_item_id: number; delta_qty: string }>(
        `SELECT inventory_item_id, delta_qty FROM inventory_transactions WHERE order_id = $1 AND reason = 'order_deduction'`,
        [order.id],
      );
      for (const txn of txns.rows) {
        const restoreQty = Math.abs(Number(txn.delta_qty));
        await client.query(
          `UPDATE inventory_items SET stock_qty = stock_qty + $1, updated_at = NOW() WHERE id = $2`,
          [restoreQty, txn.inventory_item_id],
        );
        await client.query(
          `INSERT INTO inventory_transactions (inventory_item_id, delta_qty, reason, order_id, actor_name)
           VALUES ($1, $2, 'order_restock', $3, $4)`,
          [txn.inventory_item_id, restoreQty, order.id, actorName],
        );
        restocked = true;
      }
    }

    await client.query(`UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, [nextStatus, order.id]);
    await client.query(
      `INSERT INTO order_status_history (order_id, status, actor_role, actor_name, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [order.id, nextStatus, actor.role, actorName, notes ?? null],
    );

    await appendAuditLog(
      {
        eventType: 'order.status_changed',
        actorId: actor.id,
        actorRole: actor.role,
        entityType: 'order',
        entityId: order.reference,
        payload: { from: order.status, to: nextStatus, restocked, notes: notes ?? null },
      },
      client,
    );

    return { ok: true, status: nextStatus, restocked };
  });
}
