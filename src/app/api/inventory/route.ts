import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/pg';
import { requireRole } from '@/lib/rbac';
import { ensureInitialized } from '@/lib/seed';
import { appendAuditLog } from '@/lib/audit';

export async function GET(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const [itemsRes, txnsRes] = await Promise.all([
      query(
        `SELECT id, sku, name, unit, stock_qty, reorder_level, unit_cost_fils, updated_at
         FROM inventory_items
         ORDER BY (stock_qty / NULLIF(reorder_level, 0)) ASC, id ASC`,
      ),
      query(
        `SELECT t.id, i.sku, i.name, t.delta_qty, t.reason, t.actor_name, t.created_at
         FROM inventory_transactions t
         JOIN inventory_items i ON i.id = t.inventory_item_id
         ORDER BY t.id DESC
         LIMIT 40`,
      ),
    ]);

    return NextResponse.json({
      items: itemsRes.rows,
      recentTransactions: txnsRes.rows,
    });
  } catch (err) {
    console.error('Error fetching inventory:', err);
    return NextResponse.json({ error: 'Failed to load inventory' }, { status: 500 });
  }
}

const adjustSchema = z.object({
  sku: z.string().trim().min(1),
  deltaQty: z.coerce.number().finite().refine((v) => v !== 0, 'deltaQty must be non-zero'),
  reason: z.string().trim().min(2).max(120).default('manual_restock'),
});

export async function POST(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const parsed = adjustSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid adjustment' }, { status: 400 });
    }

    const outcome = await withTransaction(async (client) => {
      const cur = await client.query<{ id: number; sku: string; name: string; stock_qty: string }>(
        `SELECT id, sku, name, stock_qty FROM inventory_items WHERE sku = $1 FOR UPDATE`,
        [parsed.data.sku],
      );
      const item = cur.rows[0];
      if (!item) return { ok: false as const, status: 404, error: `Inventory SKU ${parsed.data.sku} not found.` };

      const nextQty = Number(item.stock_qty) + parsed.data.deltaQty;
      if (nextQty < 0) {
        return {
          ok: false as const,
          status: 409,
          error: `Adjustment would result in negative stock (${nextQty.toFixed(3)}) for ${item.name}.`,
        };
      }

      await client.query(`UPDATE inventory_items SET stock_qty = $1, updated_at = NOW() WHERE id = $2`, [
        nextQty.toFixed(3),
        item.id,
      ]);
      await client.query(
        `INSERT INTO inventory_transactions (inventory_item_id, delta_qty, reason, actor_name)
         VALUES ($1, $2, $3, $4)`,
        [item.id, parsed.data.deltaQty, parsed.data.reason, auth.actor.name],
      );

      await appendAuditLog(
        {
          eventType: 'inventory.adjusted',
          actorId: auth.actor.id,
          actorRole: auth.actor.role,
          entityType: 'inventory_item',
          entityId: item.sku,
          payload: { deltaQty: parsed.data.deltaQty, newQty: nextQty, reason: parsed.data.reason },
        },
        client,
      );

      return { ok: true as const, sku: item.sku, stockQty: nextQty };
    });

    if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    return NextResponse.json({ success: true, sku: outcome.sku, stockQty: outcome.stockQty });
  } catch (err) {
    console.error('Error adjusting inventory:', err);
    return NextResponse.json({ error: 'Failed to adjust inventory' }, { status: 500 });
  }
}
