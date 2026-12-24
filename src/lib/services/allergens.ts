import crypto from 'node:crypto';
import { query } from '../pg';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';

export const STANDARD_ALLERGENS = [
  'nuts',
  'peanuts',
  'gluten',
  'dairy',
  'shellfish',
  'fish',
  'eggs',
  'soy',
  'sesame',
] as const;

export type StandardAllergen = (typeof STANDARD_ALLERGENS)[number];

const ALLERGEN_PATTERNS: Array<{ allergen: StandardAllergen; regex: RegExp }> = [
  { allergen: 'peanuts', regex: /\b(peanuts?|groundnuts?)\b|فول\s*سوداني/i },
  { allergen: 'nuts', regex: /\b(tree\s*nuts?|nuts?|almonds?|pistachios?|cashews?|walnuts?|hazelnuts?)\b|مكسرات|لوز|فستق/i },
  { allergen: 'gluten', regex: /\b(gluten|celiac|coeliac|wheat|barley|rye)\b|جلوتين|قمح/i },
  { allergen: 'dairy', regex: /\b(dairy|lactose|milk|butter|cheese|cream|casein|whey|ghee)\b|حليب|ألبان|جبن|لاكتوز|كازين/i },
  { allergen: 'shellfish', regex: /\b(shellfish|shrimp|prawns?|crab|lobster|crustaceans?)\b|محار|روبيان|جمبري/i },
  { allergen: 'fish', regex: /\b(fish|seafood|sea\s*bass|salmon|tuna)\b|سمك|مأكولات\s*بحرية/i },
  { allergen: 'eggs', regex: /\b(eggs?|albumin)\b|بيض/i },
  { allergen: 'soy', regex: /\b(soy|soya|soybeans?|tofu)\b|صويا/i },
  { allergen: 'sesame', regex: /\b(sesame|tahini)\b|سمسم|طحينة/i },
];

const UNTRACKED_ALLERGEN_PATTERN =
  /\b(mustard|celery|lupin|sulfites?|sulphites?|mollus[ck]s?|corn|garlic|onion|nightshades?|kiwi|banana|strawberry|coconut|citrus|msg|histamine|fructose)\b/i;

export function extractUntrackedAllergensFromText(text: string): string[] {
  const matches = text.match(new RegExp(UNTRACKED_ALLERGEN_PATTERN.source, 'gi'));
  return matches ? [...new Set(matches.map((m) => m.toLowerCase()))] : [];
}

export interface MenuItemAllergenRow {
  id: number;
  sku: string;
  category: string;
  name: string;
  name_ar: string;
  description: string;
  description_ar: string;
  price_fils: number;
  is_veg: boolean;
  available: boolean;
  allergen_verification_status: 'verified' | 'unverified' | 'unknown';
  allergens_present: string[];
  allergens_free_of: string[];
  allergen_verified_by: string | null;
}

export interface AllergenRecommendationResult {
  requestedAllergens: StandardAllergen[];
  safeVerifiedItems: MenuItemAllergenRow[];
  excludedContains: MenuItemAllergenRow[];
  unverifiedRefused: MenuItemAllergenRow[];
  requiresStaffVerification: boolean;
  escalationTicketId: string | null;
  safetyNotice: string;
}

export function extractAllergensFromText(text: string): StandardAllergen[] {
  const found = new Set<StandardAllergen>();
  for (const { allergen, regex } of ALLERGEN_PATTERNS) {
    if (regex.test(text)) {
      found.add(allergen);
    }
  }
  return [...found];
}

/**
 * Evaluates menu items strictly against restaurant-verified allergen records.
 * NEVER invents allergen information or guarantees safety for unverified/unknown items.
 */
export async function recommendVerifiedAllergenSafeMenu(opts: {
  allergens: StandardAllergen[];
  vegOnly?: boolean;
  specificDishQuery?: string;
  guestName?: string;
  contact?: string;
  createEscalationOnUnverified?: boolean;
}): Promise<AllergenRecommendationResult> {
  await ensureInitialized();

  const res = await query<MenuItemAllergenRow>(
    `SELECT id, sku, category, name, name_ar, description, description_ar, price_fils, is_veg, available,
            allergen_verification_status, allergens_present, allergens_free_of, allergen_verified_by
     FROM menu_items
     WHERE available = TRUE
     ORDER BY category ASC, id ASC`,
  );

  let items = res.rows;
  if (opts.vegOnly) {
    items = items.filter((i) => i.is_veg);
  }

  const safeVerifiedItems: MenuItemAllergenRow[] = [];
  const excludedContains: MenuItemAllergenRow[] = [];
  const unverifiedRefused: MenuItemAllergenRow[] = [];

  for (const item of items) {
    const present = Array.isArray(item.allergens_present) ? item.allergens_present : [];
    const freeOf = Array.isArray(item.allergens_free_of) ? item.allergens_free_of : [];

    // First check if any requested allergen is explicitly present
    const containsAny = opts.allergens.some((a) => present.includes(a));
    if (containsAny) {
      excludedContains.push(item);
      continue;
    }

    // Strict verification gate: must be restaurant-verified AND explicitly listed in allergens_free_of
    if (item.allergen_verification_status !== 'verified') {
      unverifiedRefused.push(item);
      continue;
    }

    const allVerifiedFree = opts.allergens.every((a) => freeOf.includes(a));
    if (allVerifiedFree) {
      safeVerifiedItems.push(item);
    } else {
      unverifiedRefused.push(item);
    }
  }

  // Check if guest specifically asked about an unverified item
  const queryLower = (opts.specificDishQuery || '').toLowerCase();
  const askedAboutUnverified =
    queryLower.length > 0 &&
    unverifiedRefused.some(
      (u) =>
        queryLower.includes(u.name.toLowerCase()) ||
        u.name
          .toLowerCase()
          .split(/\s+/)
          .some((tok) => tok.length >= 4 && queryLower.includes(tok)),
    );

  const requiresStaffVerification = askedAboutUnverified || safeVerifiedItems.length === 0;
  let escalationTicketId: string | null = null;

  if (requiresStaffVerification && opts.createEscalationOnUnverified) {
    escalationTicketId = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const reason = askedAboutUnverified
      ? `Guest asked about unverified menu item(s) for allergen(s): ${opts.allergens.join(', ')}. Query: "${opts.specificDishQuery}"`
      : `No verified allergen-safe dishes matched restrictions: ${opts.allergens.join(', ')}`;

    await query(
      `INSERT INTO escalations (ticket_id, category, priority, guest_name, contact, reason, status)
       VALUES ($1, 'allergen_safety', 'high', $2, $3, $4, 'open')`,
      [escalationTicketId, opts.guestName || 'Guest', opts.contact || null, reason],
    );

    await appendAuditLog({
      eventType: 'escalation.allergen_safety_created',
      actorId: 'concierge',
      actorRole: 'system',
      entityType: 'escalation',
      entityId: escalationTicketId,
      payload: { allergens: opts.allergens, askedAboutUnverified },
    });
  }

  const safetyNotice =
    'Allergen recommendations strictly use restaurant-verified records. Unverified or seasonal items are never guaranteed safe; please notify your server of severe allergies before ordering.';

  return {
    requestedAllergens: opts.allergens,
    safeVerifiedItems,
    excludedContains,
    unverifiedRefused,
    requiresStaffVerification,
    escalationTicketId,
    safetyNotice,
  };
}
