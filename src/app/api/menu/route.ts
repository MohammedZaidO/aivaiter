import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/pg';
import { ensureInitialized } from '@/lib/seed';
import { requireRole } from '@/lib/rbac';
import { appendAuditLog } from '@/lib/audit';
import {
  recommendVerifiedAllergenSafeMenu,
  STANDARD_ALLERGENS,
  type StandardAllergen,
} from '@/lib/services/allergens';

export async function GET(req: Request) {
  try {
    await ensureInitialized();
    const { searchParams } = new URL(req.url);
    const allergenParam = (searchParams.get('excludeAllergens') || '').trim();
    const vegOnly = searchParams.get('vegOnly') === 'true';

    if (allergenParam) {
      const requested = allergenParam
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s): s is StandardAllergen =>
          (STANDARD_ALLERGENS as readonly string[]).includes(s),
        );

      if (requested.length > 0) {
        const rec = await recommendVerifiedAllergenSafeMenu({
          allergens: requested,
          vegOnly,
          createEscalationOnUnverified: false,
        });
        return NextResponse.json(rec);
      }
    }

    const res = await query(
      `SELECT id, sku, category, name, name_ar, description, description_ar, price_fils,
              is_veg, is_halal_certified, available, prep_time_minutes,
              allergen_verification_status, allergens_present, allergens_free_of,
              allergen_verified_by, allergen_verified_at
       FROM menu_items
       ${vegOnly ? 'WHERE is_veg = TRUE' : ''}
       ORDER BY category ASC, id ASC`,
    );

    return NextResponse.json({
      items: res.rows,
      standardAllergens: STANDARD_ALLERGENS,
    });
  } catch (err) {
    console.error('Error fetching menu:', err);
    return NextResponse.json({ error: 'Failed to load menu' }, { status: 500 });
  }
}

const patchMenuSchema = z.object({
  sku: z.string().trim().min(1),
  available: z.boolean().optional(),
  priceFils: z.coerce.number().int().min(100).max(1_000_000).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ['manager', 'kitchen']);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureInitialized();
    const parsed = patchMenuSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }
    const { sku, available, priceFils } = parsed.data;
    const res = await query(
      `UPDATE menu_items
       SET available = COALESCE($2, available),
           price_fils = COALESCE($3, price_fils),
           updated_at = NOW()
       WHERE sku = $1
       RETURNING *`,
      [sku, available ?? null, priceFils ?? null],
    );
    if (!res.rows[0]) {
      return NextResponse.json({ error: `Menu item ${sku} not found` }, { status: 404 });
    }
    await appendAuditLog({
      eventType: 'menu.updated',
      actorId: auth.actor.id,
      actorRole: auth.actor.role,
      entityType: 'menu_item',
      entityId: sku,
      payload: { available: available ?? null, priceFils: priceFils ?? null },
    });
    return NextResponse.json({ success: true, item: res.rows[0] });
  } catch (err) {
    console.error('Error updating menu:', err);
    return NextResponse.json({ error: 'Failed to update menu item' }, { status: 500 });
  }
}
