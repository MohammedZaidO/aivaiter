import crypto from 'node:crypto';
import { query } from '../pg';
import { formatAed } from '../money';
import {
  extractAllergensFromText,
  extractUntrackedAllergensFromText,
  recommendVerifiedAllergenSafeMenu,
} from './allergens';
import { getFloorAvailability } from './reservations';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';

export type SupportedLang = 'en' | 'ar' | 'hi' | 'fr';

export interface ConciergeRequest {
  message: string;
  lang?: SupportedLang;
  tableCode?: string;
  guestName?: string;
  guestPhone?: string;
}

export interface ConciergeResponse {
  reply: string;
  lang: SupportedLang;
  intent:
    | 'allergen_query'
    | 'availability_check'
    | 'menu_discovery'
    | 'reservation_guidance'
    | 'order_guidance'
    | 'escalation'
    | 'hours_location'
    | 'general';
  toolUsed: string;
  verifiedData?: Record<string, unknown>;
  escalationTicketId?: string | null;
  provider: 'deterministic' | 'ollama' | 'openai';
}

export function detectLanguage(text: string, fallback: SupportedLang = 'en'): SupportedLang {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/\b(bonjour|merci|réserver|menu|table|allergie|sans\s+gluten)\b/i.test(text)) return 'fr';
  return fallback;
}

export async function handleConciergeMessage(req: ConciergeRequest): Promise<ConciergeResponse> {
  await ensureInitialized();
  const text = req.message.trim();
  const lang = req.lang ?? detectLanguage(text, 'en');

  // 1. Allergen / Dietary Safety Tool (HARD SAFETY GATE — never delegated to unverified LLM)
  const allergens = extractAllergensFromText(text);
  const untrackedAllergens = extractUntrackedAllergensFromText(text);
  const mentionsAllergy = /\b(allerg|intoleran|free|safe|dietary)\b|حساسية|خالي\s*من/i.test(text);
  if (allergens.length > 0 || untrackedAllergens.length > 0 || mentionsAllergy) {
    if (untrackedAllergens.length > 0) {
      const ticketId = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      await query(
        `INSERT INTO escalations (ticket_id, category, priority, guest_name, contact, reason, status)
         VALUES ($1, 'allergen_safety', 'high', $2, $3, $4, 'open')`,
        [
          ticketId,
          req.guestName || 'Guest',
          req.guestPhone || null,
          `Guest reported untracked allergen(s): ${untrackedAllergens.join(', ')}. Query: "${text.slice(0, 300)}"`,
        ],
      );
      await appendAuditLog({
        eventType: 'escalation.allergen_safety_created',
        actorId: 'concierge',
        actorRole: 'system',
        entityType: 'escalation',
        entityId: ticketId,
        payload: { allergens, untrackedAllergens },
      });
      return {
        reply:
          lang === 'ar'
            ? `لا يحتوي سجلنا الموثق على تحقق رسمي لمسببات الحساسية (${untrackedAllergens.join('، ')}). لا يمكنني التوصية بأطباق دون تأكيد الشيف؛ تم فتح تذكرة تحقق مباشر برقم ${ticketId}.`
            : `Our verified allergen ledger does not track (${untrackedAllergens.join(', ')}), so I cannot safely recommend dishes without chef verification. I have opened high-priority kitchen verification ticket ${ticketId}.`,
        lang,
        intent: 'allergen_query',
        toolUsed: 'allergen_untracked_escalation',
        verifiedData: { allergens, untrackedAllergens },
        escalationTicketId: ticketId,
        provider: 'deterministic',
      };
    }

    if (allergens.length === 0) {
      return {
        reply:
          lang === 'ar'
            ? 'يرجى تحديد مسببات الحساسية (مثل المكسرات، الجلوتين، الألبان، المحار، السمسم) وسأعرض لك فقط الأطباق الموثقة رسمياً من المطبخ.'
            : 'Please tell me which specific allergen(s) you need to avoid (e.g., nuts, peanuts, gluten, dairy, shellfish, sesame) and I will show only chef-verified dishes.',
        lang,
        intent: 'allergen_query',
        toolUsed: 'allergen_safety_prompt',
        provider: 'deterministic',
      };
    }

    const vegOnly = /\b(veg|vegetarian)\b|نباتي/i.test(text);
    const rec = await recommendVerifiedAllergenSafeMenu({
      allergens,
      vegOnly,
      specificDishQuery: text,
      guestName: req.guestName,
      contact: req.guestPhone,
      createEscalationOnUnverified: true,
    });

    const safeList = rec.safeVerifiedItems
      .slice(0, 6)
      .map((i) => `${lang === 'ar' ? i.name_ar : i.name} (${formatAed(i.price_fils)})`)
      .join(', ');

    const unverifiedNames = rec.unverifiedRefused.map((u) => (lang === 'ar' ? u.name_ar : u.name));

    let reply: string;
    if (lang === 'ar') {
      reply =
        rec.safeVerifiedItems.length > 0
          ? `الأطباق الموثقة من الشيف والخالية من (${allergens.join('، ')}): ${safeList}.`
          : `لا توجد أطباق موثقة حالياً تطابق قيود (${allergens.join('، ')}).`;
      if (unverifiedNames.length > 0) {
        reply += ` لا يمكنني ضمان سلامة الأطباق غير الموثقة (${unverifiedNames.join('، ')}).`;
      }
      if (rec.escalationTicketId) {
        reply += ` تم فتح تذكرة تحقق مباشر مع فريق المطبخ برقم ${rec.escalationTicketId}.`;
      }
    } else {
      reply =
        rec.safeVerifiedItems.length > 0
          ? `Chef-verified dishes free of ${allergens.join(', ')}: ${safeList}.`
          : `No currently verified menu items match all restrictions (${allergens.join(', ')}).`;
      if (unverifiedNames.length > 0) {
        reply += ` I cannot guarantee allergen safety for unverified items (${unverifiedNames.join(', ')}).`;
      }
      if (rec.escalationTicketId) {
        reply += ` I have created high-priority staff verification ticket ${rec.escalationTicketId}.`;
      }
    }

    return {
      reply,
      lang,
      intent: 'allergen_query',
      toolUsed: 'recommendVerifiedAllergenSafeMenu',
      verifiedData: {
        allergens,
        safeCount: rec.safeVerifiedItems.length,
        excludedCount: rec.excludedContains.length,
        unverifiedRefusedCount: rec.unverifiedRefused.length,
      },
      escalationTicketId: rec.escalationTicketId,
      provider: 'deterministic',
    };
  }

  // 2. Staff Escalation / Complaint Routing Tool
  if (/\b(manager|human|staff|complaint|speak\s+to|escalat)\b|مدير|شكوى|موظف/i.test(text)) {
    const ticketId = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    await query(
      `INSERT INTO escalations (ticket_id, category, priority, guest_name, contact, reason, status)
       VALUES ($1, 'complaint', 'high', $2, $3, $4, 'open')`,
      [ticketId, req.guestName || 'Guest', req.guestPhone || null, text.slice(0, 400)],
    );
    await appendAuditLog({
      eventType: 'escalation.created',
      actorId: 'concierge',
      actorRole: 'system',
      entityType: 'escalation',
      entityId: ticketId,
      payload: { source: 'concierge', lang },
    });

    return {
      reply:
        lang === 'ar'
          ? `تم توجيه طلبك إلى المدير المناوب فوراً برقم التذكرة ${ticketId}. سيتواصل معك فريق الضيافة قريباً.`
          : `I have routed your request to our duty manager under ticket ${ticketId}. A hospitality lead will assist you shortly.`,
      lang,
      intent: 'escalation',
      toolUsed: 'createEscalationTicket',
      escalationTicketId: ticketId,
      provider: 'deterministic',
    };
  }

  // 3. Live Availability Check Tool
  if (/\b(availab|free\s+table|open\s+table|seats?|tonight|capacity)\b|طاولة\s*متاحة|حجز/i.test(text)) {
    const dateMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\d{2}:\d{2})\b/i);
    const date = dateMatch ? dateMatch[1] : '2026-12-24';
    const time = timeMatch ? timeMatch[1] : '20:00';
    const floor = await getFloorAvailability(date, time);

    if (floor) {
      const freeTables = floor.tables.filter((t) => !t.occupied).map((t) => `${t.code}(${t.capacity})`);
      const reply =
        lang === 'ar'
          ? `التوافر المباشر ليوم ${date} الساعة ${time} (توقيت دبي): ${floor.freeSeats} مقعد متاح من أصل ${floor.totalSeats} (${freeTables.slice(0, 6).join('، ')}). يمكنك تأكيد الحجز مباشرة من نموذج الحجز.`
          : `Live floor availability for ${date} at ${time} (Asia/Dubai): ${floor.freeSeats} of ${floor.totalSeats} seats open (${freeTables.slice(0, 6).join(', ')}). Use the reservation panel to lock your table with instant best-fit allocation.`;

      return {
        reply,
        lang,
        intent: 'availability_check',
        toolUsed: 'getFloorAvailability',
        verifiedData: {
          slotIso: floor.slotIso,
          freeSeats: floor.freeSeats,
          totalSeats: floor.totalSeats,
          seatUtilizationPct: floor.seatUtilizationPct,
        },
        provider: 'deterministic',
      };
    }
  }

  // 4. Menu Discovery Tool (live PostgreSQL menu in integer fils)
  if (/\b(menu|dish|food|biryani|kebab|dessert|drink|price|recommend|veg|starter|main)\b|قائمة|أطباق|سعر|نباتي/i.test(text)) {
    const vegOnly = /\b(veg|vegetarian)\b|نباتي/i.test(text);
    const menuRes = await query<{ name: string; name_ar: string; category: string; price_fils: number; allergen_verification_status: string }>(
      `SELECT name, name_ar, category, price_fils, allergen_verification_status
       FROM menu_items
       WHERE available = TRUE ${vegOnly ? 'AND is_veg = TRUE' : ''}
       ORDER BY id ASC
       LIMIT 6`,
    );

    const summary = menuRes.rows
      .map(
        (m) =>
          `${lang === 'ar' ? m.name_ar : m.name} — ${formatAed(m.price_fils)}${m.allergen_verification_status === 'verified' ? ' [verified]' : ''}`,
      )
      .join(' · ');

    return {
      reply:
        lang === 'ar'
          ? `أبرز الأطباق المتوفرة حالياً: ${summary}. يمكنك إضافتها للطلب مباشرة من القائمة.`
          : `Currently available highlights: ${summary}. You can add verified items directly to your table order.`,
      lang,
      intent: 'menu_discovery',
      toolUsed: 'queryLiveMenu',
      verifiedData: { count: menuRes.rows.length, vegOnly },
      provider: 'deterministic',
    };
  }

  // 5. Hours & Location
  if (/\b(hours?|open|close|location|address|where|parking|dubai)\b|ساعات|موقع|عنوان|موقف/i.test(text)) {
    return {
      reply:
        lang === 'ar'
          ? 'نستقبلكم يومياً من 12:00 ظهراً حتى 11:30 مساءً (توقيت دبي +04:00) في الخليج التجاري، دبي مع خدمة صف السيارات المجانية.'
          : 'We are open daily from 12:00 PM to 11:30 PM (Asia/Dubai, +04:00) in Business Bay, Dubai, with complimentary valet parking.',
      lang,
      intent: 'hours_location',
      toolUsed: 'restaurantFacts',
      provider: 'deterministic',
    };
  }

  // 6. General hospitality guidance
  return {
    reply:
      lang === 'ar'
        ? 'مرحباً بك في AIVaiter! يمكنني التحقق من توافر الطاولات، توصية أطباق موثقة خالية من مسببات الحساسية، استقبال طلبات الطاولة، أو توجيهك للمدير المناوب.'
        : 'Welcome to AIVaiter! I can check live table availability, recommend chef-verified allergen-safe dishes, help place a validated table order, or escalate directly to our duty manager.',
    lang,
    intent: 'general',
    toolUsed: 'hospitalityHelp',
    provider: 'deterministic',
  };
}
