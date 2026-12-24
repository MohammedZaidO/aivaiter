import fs from 'node:fs';
import path from 'node:path';
import { getPool, withTransaction } from './pg';
import { hashToken } from './rbac';
import { appendAuditLog } from './audit';

export const DEMO_TOKENS = {
  manager: 'aivaiter-demo-manager',
  host: 'aivaiter-demo-host',
  kitchen: 'aivaiter-demo-kitchen',
  staff: 'aivaiter-demo-staff',
} as const;

let initializedPromise: Promise<void> | null = null;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function ensureInitialized(): Promise<void> {
  if (!initializedPromise) {
    initializedPromise = initSchemaAndSeed().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  return initializedPromise;
}

export async function initSchemaAndSeed(forceReset = false): Promise<void> {
  const schemaPath = path.join(process.cwd(), 'src', 'lib', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await getPool().query(schemaSql);

  if (forceReset) {
    await getPool().query(`
      TRUNCATE TABLE
        audit_logs,
        pos_outbox,
        manager_approvals,
        escalations,
        inventory_transactions,
        order_status_history,
        order_items,
        orders,
        recipe_ingredients,
        inventory_items,
        menu_items,
        reservations,
        dining_tables,
        historical_shifts,
        staff_users
      RESTART IDENTITY CASCADE
    `);
  }

  await withTransaction(async (client) => {
    // 1. Staff users (RBAC)
    const staffCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM staff_users');
    if (Number(staffCount.rows[0].count) === 0) {
      const staffRows = [
        ['tariq@aivaiter.demo', 'Tariq Al-Mansoori', 'manager', hashToken(DEMO_TOKENS.manager)],
        ['layla@aivaiter.demo', 'Layla Hassan', 'host', hashToken(DEMO_TOKENS.host)],
        ['arjun@aivaiter.demo', 'Chef Arjun Menon', 'kitchen', hashToken(DEMO_TOKENS.kitchen)],
        ['sara@aivaiter.demo', 'Sara Al-Zaabi', 'staff', hashToken(DEMO_TOKENS.staff)],
      ];
      for (const [email, name, role, tokenHash] of staffRows) {
        await client.query(
          `INSERT INTO staff_users (email, name, role, token_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING`,
          [email, name, role, tokenHash],
        );
      }
    }

    // 2. Dining tables (12 tables, 48 seats across 4 zones, with combinable groups G1 & G2)
    const tableCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM dining_tables');
    if (Number(tableCount.rows[0].count) === 0) {
      const tables: Array<[string, string, number, number, string | null]> = [
        ['T1', 'window', 2, 1, null],
        ['T2', 'window', 2, 1, null],
        ['T3', 'window', 4, 2, null],
        ['T4', 'main_dining', 2, 1, 'G1'],
        ['T5', 'main_dining', 4, 2, 'G1'],
        ['T6', 'main_dining', 4, 2, 'G1'],
        ['T7', 'main_dining', 6, 3, null],
        ['T8', 'terrace', 2, 1, 'G2'],
        ['T9', 'terrace', 4, 2, 'G2'],
        ['T10', 'terrace', 4, 2, 'G2'],
        ['T11', 'private_lounge', 6, 4, null],
        ['T12', 'private_lounge', 8, 4, null],
      ];
      for (const [code, zone, cap, minP, grp] of tables) {
        await client.query(
          `INSERT INTO dining_tables (code, zone, capacity, min_party, combinable_group)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (code) DO NOTHING`,
          [code, zone, cap, minP, grp],
        );
      }
    }

    // 3. Menu items (14 items, integer fils, Arabic translations, explicit allergen verification status)
    const menuCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM menu_items');
    if (Number(menuCount.rows[0].count) === 0) {
      const items: Array<{
        sku: string;
        category: string;
        name: string;
        name_ar: string;
        description: string;
        description_ar: string;
        price_fils: number;
        is_veg: boolean;
        prep_time_minutes: number;
        status: 'verified' | 'unverified' | 'unknown';
        present: string[];
        freeOf: string[];
        verifiedBy: string | null;
      }> = [
        {
          sku: 'SIG-BIRYANI',
          category: 'Signature Dishes',
          name: 'Royal Lamb Biryani',
          name_ar: 'برياني لحم ملكي',
          description: 'Slow-cooked saffron basmati rice layered with tender Emirati-spiced lamb.',
          description_ar: 'أرز بسمتي بالزعفران مطهو ببطء مع لحم الضأن المتبل بالبهارات الإماراتية.',
          price_fils: 8500,
          is_veg: false,
          prep_time_minutes: 22,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['nuts', 'peanuts', 'gluten', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'SIG-BUTTER-CHKN',
          category: 'Signature Dishes',
          name: 'Saffron Butter Chicken',
          name_ar: 'دجاج بالزبدة والزعفران',
          description: 'Charcoal-grilled chicken simmered in tomato, butter, and cashew-free saffron gravy.',
          description_ar: 'دجاج مشوي على الفحم في صلصة الطماطم والزبدة والزعفران الخالية من المكسرات.',
          price_fils: 7500,
          is_veg: false,
          prep_time_minutes: 18,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['nuts', 'peanuts', 'gluten', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'STR-GALOUTI',
          category: 'Starters',
          name: 'Galouti Lamb Kebab',
          name_ar: 'كباب غالوتي لحم',
          description: 'Spiced minced lamb medallions served on crisp saffron paratha.',
          description_ar: 'أقراص لحم ضأن متبلة تقدم على خبز البراتا بالزعفران.',
          price_fils: 6500,
          is_veg: false,
          prep_time_minutes: 14,
          status: 'verified',
          present: ['gluten', 'dairy'],
          freeOf: ['nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'STR-HUMMUS',
          category: 'Starters',
          name: 'Smoked Beiruti Hummus',
          name_ar: 'حمص بيروتي مدخن',
          description: 'Whipped chickpea purée with tahini, cold-pressed olive oil, and sumac.',
          description_ar: 'حمص مهروس مع الطحينة وزيت الزيتون البكر والسماق.',
          price_fils: 3800,
          is_veg: true,
          prep_time_minutes: 8,
          status: 'verified',
          present: ['sesame'],
          freeOf: ['dairy', 'gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'STR-PANEER-TIKKA',
          category: 'Starters',
          name: 'Paneer Pakeezah Tikka',
          name_ar: 'بانير باقيزة تيكا',
          description: 'Cottage cheese cubes marinated in yogurt and yellow chili, tandoor-roasted.',
          description_ar: 'مكعبات جبن البانير متبلة بالزبادي والفلفل الأصفر ومشوية في التندور.',
          price_fils: 5500,
          is_veg: true,
          prep_time_minutes: 14,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'MC-DAL-SAFFRON',
          category: 'Main Course',
          name: 'Dal Saffron',
          name_ar: 'دال بالزعفران',
          description: 'Black lentils slow-simmered 16 hours with cultured butter and fenugreek.',
          description_ar: 'عدس أسود مطهو ببطء لمدة ١٦ ساعة مع الزبدة والحلبة.',
          price_fils: 5000,
          is_veg: true,
          prep_time_minutes: 12,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'MC-GRILLED-SEABASS',
          category: 'Main Course',
          name: 'Chermoula Sea Bass',
          name_ar: 'قاروص مشوي بالشرمولة',
          description: 'Line-caught Mediterranean sea bass with herb chermoula and lemon-olive oil.',
          description_ar: 'سمك قاروص متوسطي مشوي بتتبيلة الشرمولة والأعشاب وزيت الزيتون.',
          price_fils: 11500,
          is_veg: false,
          prep_time_minutes: 20,
          status: 'verified',
          present: ['fish'],
          freeOf: ['dairy', 'gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'MC-ROGAN-JOSH',
          category: 'Main Course',
          name: 'Kashmiri Rogan Josh',
          name_ar: 'روغان جوش كشميري',
          description: 'Braised lamb shoulder in Kashmiri chili and cardamom yogurt jus.',
          description_ar: 'كتف ضأن مطهو ببطء في صلصة الفلفل الكشميري والهيل والزبادي.',
          price_fils: 8000,
          is_veg: false,
          prep_time_minutes: 18,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'MC-VEG-BIRYANI',
          category: 'Main Course',
          name: 'Subz Tarkari Biryani',
          name_ar: 'برياني خضار موسمية',
          description: 'Seasonal roasted vegetables and fragrant basmati rice sealed in dum pot.',
          description_ar: 'خضار موسمية مشوية مع أرز بسمتي عطري مطهو على البخار.',
          price_fils: 6500,
          is_veg: true,
          prep_time_minutes: 18,
          status: 'verified',
          present: [],
          freeOf: ['dairy', 'gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'MC-SEASONAL-PASTA',
          category: 'Main Course',
          name: 'Chef Seasonal Truffle Tagliatelle',
          name_ar: 'تالياتيلي بالكمأة الموسمية',
          description: 'Rotating chef special pasta with black truffle cream (supplier allergen sheet pending).',
          description_ar: 'باستا الشيف الموسمية بكريمة الكمأة السوداء (بانتظار توثيق مسببات الحساسية).',
          price_fils: 9200,
          is_veg: true,
          prep_time_minutes: 16,
          status: 'unverified',
          present: ['gluten', 'dairy'],
          freeOf: [],
          verifiedBy: null,
        },
        {
          sku: 'DES-SHAHI-TUKDA',
          category: 'Desserts',
          name: 'Shahi Tukda',
          name_ar: 'شاهي توكدا',
          description: 'Crisp brioche soaked in saffron rabri milk, garnished with pistachios and almonds.',
          description_ar: 'خبز بريوش مقرمش منقوع في حليب الزعفران ومزين بالفستق واللوز.',
          price_fils: 3500,
          is_veg: true,
          prep_time_minutes: 8,
          status: 'verified',
          present: ['gluten', 'dairy', 'nuts'],
          freeOf: ['peanuts', 'shellfish', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'DES-DATE-TART',
          category: 'Desserts',
          name: 'Liwa Khalas Date Tart',
          name_ar: 'تارت تمر خلاص ليوا',
          description: 'Artisanal pastry shell filled with spiced Khalas date caramel (bakery audit pending).',
          description_ar: 'تارت مقرمش محشو بكراميل تمر خلاص المتبل (بانتظار مراجعة المخبز).',
          price_fils: 4200,
          is_veg: true,
          prep_time_minutes: 7,
          status: 'unknown',
          present: [],
          freeOf: [],
          verifiedBy: null,
        },
        {
          sku: 'BEV-KARAK',
          category: 'Beverages',
          name: 'Emirati Karak Chai',
          name_ar: 'شاي كرك إماراتي',
          description: 'Assam black tea simmered with crushed cardamom, ginger, and evaporated milk.',
          description_ar: 'شاي أسود مطهو مع الهيل والزنجبيل والحليب المبخر.',
          price_fils: 1500,
          is_veg: true,
          prep_time_minutes: 5,
          status: 'verified',
          present: ['dairy'],
          freeOf: ['gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
        {
          sku: 'BEV-LIME-MINT',
          category: 'Beverages',
          name: 'Fresh Lime & Mint Cooler',
          name_ar: 'عصير ليمون ونعناع طازج',
          description: 'Hand-pressed lime juice with crushed garden mint and sparkling water.',
          description_ar: 'عصير ليمون طازج مع أوراق النعناع والمياه الفوارة.',
          price_fils: 2000,
          is_veg: true,
          prep_time_minutes: 4,
          status: 'verified',
          present: [],
          freeOf: ['dairy', 'gluten', 'nuts', 'peanuts', 'shellfish', 'eggs', 'soy', 'sesame'],
          verifiedBy: 'Chef Tariq Al-Mansoori',
        },
      ];

      for (const item of items) {
        await client.query(
          `INSERT INTO menu_items
            (sku, category, name, name_ar, description, description_ar, price_fils, is_veg, prep_time_minutes,
             allergen_verification_status, allergens_present, allergens_free_of, allergen_verified_by, allergen_verified_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13, CASE WHEN $10 = 'verified' THEN NOW() ELSE NULL END)
           ON CONFLICT (sku) DO NOTHING`,
          [
            item.sku,
            item.category,
            item.name,
            item.name_ar,
            item.description,
            item.description_ar,
            item.price_fils,
            item.is_veg,
            item.prep_time_minutes,
            item.status,
            JSON.stringify(item.present),
            JSON.stringify(item.freeOf),
            item.verifiedBy,
          ],
        );
      }
    }

    // 4. Inventory items + recipe mappings
    const invCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM inventory_items');
    if (Number(invCount.rows[0].count) === 0) {
      const invRows: Array<[string, string, string, number, number, number]> = [
        ['ING-LAMB', 'Halal Lamb Cuts', 'kg', 18.0, 5.0, 5200],
        ['ING-CHICKEN', 'Free-Range Chicken Breast', 'kg', 22.0, 6.0, 2800],
        ['ING-BASMATI', 'Aged Saffron Basmati Rice', 'kg', 35.0, 10.0, 1100],
        ['ING-SAFFRON', 'Kashmiri Saffron Threads', 'g', 40.0, 10.0, 450],
        ['ING-PANEER', 'Fresh Paneer Cheese', 'kg', 12.0, 3.0, 3200],
        ['ING-SEABASS', 'Mediterranean Sea Bass Fillets', 'portion', 16.0, 5.0, 4800],
        ['ING-LENTILS', 'Black Urad Lentils', 'kg', 20.0, 5.0, 900],
        ['ING-CHICKPEA', 'Chickpeas & Tahini Base', 'kg', 14.0, 4.0, 1400],
        ['ING-DAIRY', 'Cultured Butter & Cream', 'L', 25.0, 6.0, 1600],
        ['ING-PASTA', 'Artisanal Tagliatelle & Truffle', 'portion', 10.0, 4.0, 3400],
        ['ING-DESSERT', 'Brioche, Pistachio & Date Base', 'portion', 24.0, 6.0, 1200],
        ['ING-BEV', 'Tea, Lime & Mint Mix', 'portion', 80.0, 15.0, 300],
      ];
      for (const [sku, name, unit, stock, reorder, cost] of invRows) {
        await client.query(
          `INSERT INTO inventory_items (sku, name, unit, stock_qty, reorder_level, unit_cost_fils)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (sku) DO NOTHING`,
          [sku, name, unit, stock, reorder, cost],
        );
      }

      const recipeMap: Array<[string, string, number]> = [
        ['SIG-BIRYANI', 'ING-LAMB', 0.28],
        ['SIG-BIRYANI', 'ING-BASMATI', 0.22],
        ['SIG-BIRYANI', 'ING-SAFFRON', 0.3],
        ['SIG-BUTTER-CHKN', 'ING-CHICKEN', 0.25],
        ['SIG-BUTTER-CHKN', 'ING-DAIRY', 0.12],
        ['STR-GALOUTI', 'ING-LAMB', 0.18],
        ['STR-HUMMUS', 'ING-CHICKPEA', 0.18],
        ['STR-PANEER-TIKKA', 'ING-PANEER', 0.2],
        ['MC-DAL-SAFFRON', 'ING-LENTILS', 0.16],
        ['MC-DAL-SAFFRON', 'ING-DAIRY', 0.08],
        ['MC-GRILLED-SEABASS', 'ING-SEABASS', 1.0],
        ['MC-ROGAN-JOSH', 'ING-LAMB', 0.26],
        ['MC-VEG-BIRYANI', 'ING-BASMATI', 0.22],
        ['MC-SEASONAL-PASTA', 'ING-PASTA', 1.0],
        ['DES-SHAHI-TUKDA', 'ING-DESSERT', 1.0],
        ['DES-DATE-TART', 'ING-DESSERT', 1.0],
        ['BEV-KARAK', 'ING-BEV', 1.0],
        ['BEV-LIME-MINT', 'ING-BEV', 1.0],
      ];

      for (const [menuSku, invSku, qty] of recipeMap) {
        await client.query(
          `INSERT INTO recipe_ingredients (menu_item_id, inventory_item_id, qty_per_serving)
           SELECT m.id, i.id, $3
           FROM menu_items m, inventory_items i
           WHERE m.sku = $1 AND i.sku = $2
           ON CONFLICT DO NOTHING`,
          [menuSku, invSku, qty],
        );
      }
    }

    // 5. 90-day synthetic multi-shift historical dataset (deterministic seed for reproducible WAPE/MAE)
    const histCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM historical_shifts');
    if (Number(histCount.rows[0].count) === 0) {
      const rand = mulberry32(20261224);
      const baseDate = new Date('2026-09-25T00:00:00Z');
      // UAE restaurant pattern: Friday (5) and Saturday (6) peak dinners; Thursday (4) elevated
      const dowLunchMult = [0.85, 0.88, 0.92, 0.95, 1.05, 1.25, 1.20];
      const dowDinnerMult = [0.90, 0.85, 0.95, 1.02, 1.22, 1.48, 1.42];
      const categories = ['Signature Dishes', 'Main Course', 'Starters', 'Desserts'];

      for (let dayOffset = 0; dayOffset < 90; dayOffset++) {
        const d = new Date(baseDate.getTime() + dayOffset * 86_400_000);
        const dateStr = d.toISOString().slice(0, 10);
        const dow = d.getUTCDay();
        const trend = 1 + dayOffset * 0.0012; // gentle +10.8% seasonal ramp into Dubai winter

        for (const shift of ['lunch', 'dinner'] as const) {
          const baseCovers = shift === 'lunch' ? 38 : 68;
          const mult = shift === 'lunch' ? dowLunchMult[dow] : dowDinnerMult[dow];
          const noise = 0.93 + rand() * 0.14; // +/- 7% realistic variance
          const covers = Math.max(12, Math.round(baseCovers * mult * trend * noise));
          const ordersCount = Math.max(5, Math.round(covers * (0.44 + rand() * 0.06)));
          const avgCheckFils = shift === 'lunch' ? 11_800 : 16_400;
          const revenueFils = Math.round(covers * avgCheckFils * (0.95 + rand() * 0.1));
          const topCat = categories[shift === 'dinner' ? 0 : (dayOffset % 2)];

          await client.query(
            `INSERT INTO historical_shifts (shift_date, day_of_week, shift_name, covers, orders_count, revenue_fils, top_category, is_synthetic)
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
             ON CONFLICT (shift_date, shift_name) DO NOTHING`,
            [dateStr, dow, shift, covers, ordersCount, revenueFils, topCat],
          );
        }
      }
    }

    // 6. Seed baseline reservations, escalation, approval, and genesis audit log
    const resCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM reservations');
    if (Number(resCount.rows[0].count) === 0) {
      const today = '2026-12-24';
      const seedRes = [
        ['RES-SEED01', 'Ahmed Al-Fayed', '+971 50 123 4567', 'ahmed@demo.ae', today, '19:30', `${today}T19:30:00+04:00`, 4, [3], ['T3'], 4, 'window', 'No nuts', 'Anniversary table', 'confirmed'],
        ['RES-SEED02', 'Sarah Johnson', '+971 55 987 6543', 'sarah@demo.ae', today, '20:00', `${today}T20:00:00+04:00`, 2, [1], ['T1'], 2, 'window', null, 'Quiet corner', 'confirmed'],
        ['RES-SEED03', 'Rajesh Kumar', '+971 56 456 7890', 'rajesh@demo.ae', today, '20:30', `${today}T20:30:00+04:00`, 6, [7], ['T7'], 6, 'main_dining', 'Vegetarian guests', 'Family dinner', 'confirmed'],
      ] as const;

      for (const r of seedRes) {
        await client.query(
          `INSERT INTO reservations
            (reference, guest_name, guest_phone, guest_email, date, time, slot_iso, slot_start, slot_end,
             duration_minutes, party_size, table_ids, table_codes, allocated_seats, zone_preference, dietary_notes, special_request, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$16::timestamptz,($16::timestamptz + INTERVAL '90 minutes'),90,$8,$9::jsonb,$10::jsonb,$11,$12,$13,$14,$15)
           ON CONFLICT (reference) DO NOTHING`,
          [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], JSON.stringify(r[8]), JSON.stringify(r[9]), r[10], r[11], r[12], r[13], r[14], r[6]],
        );
      }
    }

    const escCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM escalations');
    if (Number(escCount.rows[0].count) === 0) {
      await client.query(
        `INSERT INTO escalations (ticket_id, category, priority, booking_reference, guest_name, contact, reason, status)
         VALUES ('ESC-SEED01', 'allergen_safety', 'high', 'RES-SEED01', 'Ahmed Al-Fayed', '+971 50 123 4567',
                 'Guest inquired about Liwa Khalas Date Tart nut-free status (unverified bakery sheet). Chef verification required.', 'open')
         ON CONFLICT (ticket_id) DO NOTHING`,
      );
    }

    const appCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM manager_approvals');
    if (Number(appCount.rows[0].count) === 0) {
      await client.query(
        `INSERT INTO manager_approvals (approval_code, action_type, entity_type, entity_id, payload, requested_by, status)
         VALUES ('APR-SEED01', 'allergen_verification', 'menu_item', 'DES-DATE-TART',
                 '{"sku":"DES-DATE-TART","allergens_present":["gluten","dairy"],"allergens_free_of":["peanuts","shellfish"]}'::jsonb,
                 'arjun@aivaiter.demo', 'pending')
         ON CONFLICT (approval_code) DO NOTHING`,
      );
    }

    const auditCount = await client.query<{ count: string }>('SELECT COUNT(*) as count FROM audit_logs');
    if (Number(auditCount.rows[0].count) === 0) {
      await appendAuditLog(
        {
          eventType: 'system.seeded',
          actorId: 'system',
          actorRole: 'system',
          entityType: 'database',
          entityId: 'aivaiter-pg16',
          payload: { syntheticDataset: true, tables: 12, menuItems: 14, historicalShifts: 180 },
        },
        client,
      );
    }
  });
}
