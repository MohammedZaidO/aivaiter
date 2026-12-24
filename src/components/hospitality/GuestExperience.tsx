'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Search,
  ShoppingBag,
  Calendar,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Plus,
  Minus,
  CheckCircle2,
  Clock,
  MapPin,
} from 'lucide-react';
import { useAppContext } from './AppProviders';
import { formatAed, computeVatFils } from '@/lib/money';

interface MenuItem {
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
  prep_time_minutes: number;
  allergen_verification_status: 'verified' | 'unverified' | 'unknown';
  allergens_present: string[];
  allergens_free_of: string[];
  allergen_verified_by: string | null;
}

interface FloorSnapshot {
  slotIso: string;
  totalSeats: number;
  freeSeats: number;
  seatUtilizationPct: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolUsed?: string;
  escalationTicketId?: string | null;
}

const ALLERGEN_OPTIONS = ['nuts', 'peanuts', 'gluten', 'dairy', 'shellfish', 'sesame'] as const;

export function GuestExperience({ initialTableCode }: { initialTableCode?: string }) {
  const { lang } = useAppContext();
  const isAr = lang === 'ar';

  // Live menu + allergen filter state
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);

  // Live floor snapshot
  const [floor, setFloor] = useState<FloorSnapshot | null>(null);

  // Order cart state
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orderTableCode, setOrderTableCode] = useState(initialTableCode || 'T4');
  const [orderGuestName, setOrderGuestName] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Right-panel tab: reserve | concierge
  const [activeTab, setActiveTab] = useState<'reserve' | 'concierge'>(
    initialTableCode ? 'concierge' : 'reserve',
  );

  // Reservation form state
  const [resName, setResName] = useState('');
  const [resPhone, setResPhone] = useState('+971 50 ');
  const [resDate, setResDate] = useState('2026-12-24');
  const [resTime, setResTime] = useState('20:00');
  const [resParty, setResParty] = useState(4);
  const [resZone, setResZone] = useState<string>('');
  const [resDietary, setResDietary] = useState('');
  const [resSubmitting, setResSubmitting] = useState(false);
  const [resFeedback, setResFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Concierge chat + voice state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isAr
        ? 'مرحباً بك في AIVaiter! اسألني عن توافر الطاولات، أو الأطباق الموثقة الخالية من مسببات الحساسية، أو اطلب التواصل مع المدير.'
        : 'Welcome to AIVaiter. Ask about live table availability, chef-verified allergen-safe dishes, or request a duty manager.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [listening, setListening] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingMenu(true);
    setMenuError(null);
    try {
      const [mRes, fRes] = await Promise.all([
        fetch('/api/menu'),
        fetch(`/api/floor?date=${encodeURIComponent(resDate)}&time=${encodeURIComponent(resTime)}`),
      ]);
      if (!mRes.ok) throw new Error('Could not load menu from PostgreSQL.');
      const mJson = (await mRes.json()) as { items: MenuItem[] };
      setMenuItems(mJson.items || []);
      if (fRes.ok) {
        const fJson = (await fRes.json()) as FloorSnapshot;
        setFloor(fJson);
      }
    } catch (e) {
      setMenuError(e instanceof Error ? e.message : 'Failed to load data');
    } finally {
      setLoadingMenu(false);
    }
  }, [resDate, resTime]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const item of menuItems) set.add(item.category);
    return [...set];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (vegOnly && !item.is_veg) return false;
      if (q) {
        const hay = `${item.name} ${item.name_ar} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (excludedAllergens.length > 0) {
        // Strict allergen filter: ONLY show verified items explicitly free of all selected allergens
        if (item.allergen_verification_status !== 'verified') return false;
        const present = item.allergens_present || [];
        const freeOf = item.allergens_free_of || [];
        if (excludedAllergens.some((a) => present.includes(a))) return false;
        if (!excludedAllergens.every((a) => freeOf.includes(a))) return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegOnly, searchQuery, excludedAllergens]);

  const cartLines = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([sku, qty]) => {
        const item = menuItems.find((m) => m.sku === sku);
        return item ? { item, qty } : null;
      })
      .filter((x): x is { item: MenuItem; qty: number } => Boolean(x));
  }, [cart, menuItems]);

  const subtotalFils = useMemo(
    () => cartLines.reduce((sum, l) => sum + l.item.price_fils * l.qty, 0),
    [cartLines],
  );
  const vatFils = computeVatFils(subtotalFils);
  const totalFils = subtotalFils + vatFils;

  const toggleAllergen = (a: string) => {
    setExcludedAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const adjustCart = (sku: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[sku] || 0) + delta);
      return { ...prev, [sku]: next };
    });
  };

  const submitOrder = async () => {
    if (cartLines.length === 0) return;
    setOrderSubmitting(true);
    setOrderFeedback(null);
    try {
      const idempotencyKey = `ui-ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          tableCode: orderTableCode || undefined,
          guestName: orderGuestName || 'Table Guest',
          items: cartLines.map((l) => ({ sku: l.item.sku, quantity: l.qty })),
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        order?: { reference: string; total_fils: number };
        posEventId?: string;
      };
      if (!res.ok) {
        setOrderFeedback({ type: 'err', text: json.error || 'Order validation failed.' });
      } else {
        setCart({});
        setOrderFeedback({
          type: 'ok',
          text: isAr
            ? `تم تأكيد الطلب ${json.order?.reference} بمبلغ ${formatAed(json.order?.total_fils ?? 0)} وتحديث المخزون وإرساله لنظام نقاط البيع.`
            : `Order ${json.order?.reference} confirmed (${formatAed(json.order?.total_fils ?? 0)} incl. 5% VAT). Inventory deducted atomically & POS event ${json.posEventId} queued.`,
        });
      }
    } catch {
      setOrderFeedback({ type: 'err', text: 'Network error submitting order.' });
    } finally {
      setOrderSubmitting(false);
    }
  };

  const submitReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setResSubmitting(true);
    setResFeedback(null);
    try {
      const idempotencyKey = `ui-res-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          guestName: resName,
          guestPhone: resPhone,
          date: resDate,
          time: resTime,
          partySize: resParty,
          zonePreference: resZone || undefined,
          dietaryNotes: resDietary || undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        requiresManagerApproval?: boolean;
        approvalCode?: string;
        booking?: { reference: string; table_codes: string[]; slot_iso: string; status: string };
      };
      if (!res.ok) {
        setResFeedback({ type: 'err', text: json.error || 'Reservation could not be allocated.' });
      } else {
        const codes = json.booking?.table_codes?.join(' + ') || 'Auto';
        setResFeedback({
          type: 'ok',
          text: json.requiresManagerApproval
            ? `Large-party request ${json.booking?.reference} allocated to ${codes} and routed for manager approval (${json.approvalCode}).`
            : `Confirmed ${json.booking?.reference} · Tables: ${codes} · Slot: ${json.booking?.slot_iso}`,
        });
        setResName('');
        void loadData();
      }
    } catch {
      setResFeedback({ type: 'err', text: 'Network error creating reservation.' });
    } finally {
      setResSubmitting(false);
    }
  };

  const sendChat = async (overrideText?: string) => {
    const content = (overrideText ?? chatInput).trim();
    if (!content || chatSending) return;
    setChatInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: content }]);
    setChatSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          lang,
          tableCode: initialTableCode,
          guestName: resName || orderGuestName || 'Guest',
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        error?: string;
        toolUsed?: string;
        escalationTicketId?: string | null;
      };
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: json.reply || json.error || 'Unable to respond right now.',
          toolUsed: json.toolUsed,
          escalationTicketId: json.escalationTicketId,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: 'Connection error contacting concierge.' },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  const toggleVoice = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void; stop: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void; stop: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void; stop: () => void } }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          role: 'assistant',
          text: 'Browser voice recognition is unavailable in this browser; please type your request below.',
        },
      ]);
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = isAr ? 'ar-AE' : 'en-US';
    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript || '';
      if (transcript) void sendChat(transcript);
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Editorial Header */}
      <section className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 md:flex-row md:items-end">
        <div>
          <p className="mb-1.5 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
            {initialTableCode
              ? isAr
                ? `طلب مباشر للطاولة ${initialTableCode}`
                : `QR Table Ordering · Table ${initialTableCode}`
              : isAr
                ? 'منصة الضيافة الذكية · الخليج التجاري، دبي'
                : 'Hospitality Intelligence · Business Bay, Dubai'}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
            {isAr ? 'ضيافة دقيقة، وقائمة موثقة بالكامل.' : 'Precision hospitality, verified at every table.'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--ink-muted)] sm:text-base">
            {isAr
              ? 'حجوزات فورية بتخصيص ذكي للطاولات، توصيات طعام موثقة لمسببات الحساسية فقط، وطلبات مرتبطة لحظياً بالمطبخ والمخزون.'
              : 'Best-fit table allocation with zero overbooking, chef-verified allergen safety, and real-time kitchen & inventory synchronization.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="font-mono">12:00–23:30 +04:00</span>
          </div>
          {floor && (
            <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
              <MapPin className="h-3.5 w-3.5 text-[var(--verified)]" />
              <span className="font-mono tabular-nums">
                {floor.freeSeats}/{floor.totalSeats} {isAr ? 'مقعد متاح' : 'seats open'} ({resTime})
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Verified Menu & Allergen Explorer */}
        <section className="space-y-5 lg:col-span-7">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                  {isAr ? 'القائمة الموثقة لمسببات الحساسية' : 'Verified Menu & Allergen Guard'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {isAr
                    ? 'اختيار مسببات الحساسية يخفي تلقائياً أي طبق غير موثق من الشيف.'
                    : 'Selecting allergens filters strictly to chef-verified safe dishes — unverified items are never guaranteed.'}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={vegOnly}
                  onChange={(e) => setVegOnly(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>{isAr ? 'نباتي فقط' : 'Vegetarian only'}</span>
              </label>
            </div>

            {/* Search + Category Pills */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--ink-muted)] rtl:right-3 rtl:left-auto" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث في الأطباق...' : 'Search dishes or ingredients...'}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none rtl:pr-9 rtl:pl-3"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Allergen Exclusion Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                {isAr ? 'استبعاد مسببات الحساسية:' : 'Exclude allergens:'}
              </span>
              {ALLERGEN_OPTIONS.map((a) => {
                const active = excludedAllergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--danger)] text-white'
                        : 'border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {active ? `✕ ${a}` : a}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Menu List */}
          {loadingMenu ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
              Loading live PostgreSQL menu...
            </div>
          ) : menuError ? (
            <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]">
              {menuError}
            </div>
          ) : filteredMenu.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
              {isAr
                ? 'لا توجد أطباق موثقة تطابق هذه الفلاتر. تواصل مع الكونسيرج لفتح تذكرة تحقق مع المطبخ.'
                : 'No chef-verified dishes match your current filters. Use the Concierge to request direct kitchen verification.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredMenu.map((item) => {
                const qty = cart[item.sku] || 0;
                const verified = item.allergen_verification_status === 'verified';
                return (
                  <article
                    key={item.sku}
                    className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]/50"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--ink)]">
                          {isAr ? item.name_ar : item.name}
                        </h3>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                          {formatAed(item.price_fils)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                        {isAr ? item.description_ar : item.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {verified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--verified-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--verified)]">
                            <ShieldCheck className="h-3 w-3" />
                            {isAr ? 'موثق من الشيف' : 'Chef Verified'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
                            <AlertTriangle className="h-3 w-3" />
                            {isAr ? 'غير موثق — استشر الطاقم' : 'Unverified — Ask Staff'}
                          </span>
                        )}
                        {item.is_veg && (
                          <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
                            Veg
                          </span>
                        )}
                        {item.allergens_present.length > 0 && (
                          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                            Contains: {item.allergens_present.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        ~{item.prep_time_minutes} min
                      </span>
                      {!item.available ? (
                        <span className="text-xs font-medium text-[var(--danger)]">Unavailable</span>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => adjustCart(item.sku, 1)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{isAr ? 'أضف' : 'Add'}</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5">
                          <button
                            type="button"
                            aria-label={`Remove one ${item.name}`}
                            onClick={() => adjustCart(item.sku, -1)}
                            className="p-1 text-[var(--ink)] hover:text-[var(--accent)]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[1.25rem] text-center font-mono text-xs font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add one ${item.name}`}
                            onClick={() => adjustCart(item.sku, 1)}
                            className="p-1 text-[var(--ink)] hover:text-[var(--accent)]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Active Table Order Cart */}
          {cartLines.length > 0 && (
            <div className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--ink)]">
                  <ShoppingBag className="h-4 w-4 text-[var(--accent)]" />
                  <span>{isAr ? 'ملخص طلب الطاولة' : 'Validated Table Order'}</span>
                </h3>
                <span className="font-mono text-xs text-[var(--ink-muted)]">
                  {cartLines.reduce((s, l) => s + l.qty, 0)} items
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={orderTableCode}
                  onChange={(e) => setOrderTableCode(e.target.value)}
                  placeholder="Table code (e.g. T4)"
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={orderGuestName}
                  onChange={(e) => setOrderGuestName(e.target.value)}
                  placeholder={isAr ? 'اسم الضيف (اختياري)' : 'Guest name (optional)'}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--ink)]"
                />
              </div>

              <ul className="mt-3 divide-y divide-[var(--border)] text-xs">
                {cartLines.map(({ item, qty }) => (
                  <li key={item.sku} className="flex items-center justify-between py-1.5">
                    <span>
                      {qty}× {isAr ? item.name_ar : item.name}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatAed(item.price_fils * qty)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-xs">
                <div className="flex justify-between text-[var(--ink-muted)]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatAed(subtotalFils)}</span>
                </div>
                <div className="flex justify-between text-[var(--ink-muted)]">
                  <span>UAE VAT (5%)</span>
                  <span className="font-mono tabular-nums">{formatAed(vatFils)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-[var(--ink)]">
                  <span>Total (server-verified fils)</span>
                  <span className="font-mono tabular-nums">{formatAed(totalFils)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={orderSubmitting}
                onClick={submitOrder}
                className="mt-4 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {orderSubmitting
                  ? 'Validating inventory & submitting...'
                  : isAr
                    ? 'تأكيد وإرسال للمطبخ'
                    : 'Place Validated Order'}
              </button>
            </div>
          )}

          {orderFeedback && (
            <div
              role="status"
              className={`rounded-xl border p-3.5 text-xs font-medium ${
                orderFeedback.type === 'ok'
                  ? 'border-[var(--verified)] bg-[var(--verified-soft)] text-[var(--verified)]'
                  : 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
              }`}
            >
              {orderFeedback.text}
            </div>
          )}
        </section>

        {/* Right: Contextual Panel (Reservation Engine + Multilingual Concierge) */}
        <aside className="lg:col-span-5">
          <div className="sticky top-20 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
            <div className="grid grid-cols-2 border-b border-[var(--border)]">
              <button
                type="button"
                onClick={() => setActiveTab('reserve')}
                className={`flex items-center justify-center gap-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
                  activeTab === 'reserve'
                    ? 'border-b-2 border-[var(--accent)] text-[var(--accent)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>{isAr ? 'حجز طاولة' : 'Reserve Table'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('concierge')}
                className={`flex items-center justify-center gap-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
                  activeTab === 'concierge'
                    ? 'border-b-2 border-[var(--accent)] text-[var(--accent)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span>{isAr ? 'الكونسيرج الذكي' : 'AI Concierge'}</span>
              </button>
            </div>

            {activeTab === 'reserve' ? (
              <form onSubmit={submitReservation} className="space-y-3.5 p-5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                    {isAr ? 'الاسم الكامل' : 'Guest Name'}
                  </label>
                  <input
                    required
                    type="text"
                    value={resName}
                    onChange={(e) => setResName(e.target.value)}
                    placeholder={isAr ? 'أحمد الفايد' : 'Nadia Al-Maktoum'}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                    {isAr ? 'رقم الهاتف' : 'Phone'}
                  </label>
                  <input
                    required
                    type="tel"
                    value={resPhone}
                    onChange={(e) => setResPhone(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-[var(--ink)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                      {isAr ? 'التاريخ' : 'Date'}
                    </label>
                    <input
                      required
                      type="date"
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                      {isAr ? 'الوقت (+04:00)' : 'Time (Asia/Dubai)'}
                    </label>
                    <select
                      value={resTime}
                      onChange={(e) => setResTime(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--ink)]"
                    >
                      {['12:30', '13:30', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'].map(
                        (t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                      {isAr ? 'عدد الضيوف' : 'Party Size'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={resParty}
                      onChange={(e) => setResParty(Number(e.target.value))}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                      {isAr ? 'المنطقة المفضلة' : 'Seating Zone'}
                    </label>
                    <select
                      value={resZone}
                      onChange={(e) => setResZone(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink)]"
                    >
                      <option value="">Any (Best-fit)</option>
                      <option value="window">Window</option>
                      <option value="main_dining">Main Dining</option>
                      <option value="terrace">Terrace</option>
                      <option value="private_lounge">Private Lounge</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink)]">
                    {isAr ? 'ملاحظات الحساسية / النظام الغذائي' : 'Dietary / Allergen Notes'}
                  </label>
                  <input
                    type="text"
                    value={resDietary}
                    onChange={(e) => setResDietary(e.target.value)}
                    placeholder={isAr ? 'مثلاً: حساسية مكسرات' : 'e.g. Severe nut allergy, vegetarian'}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </div>

                <p className="text-[11px] text-[var(--ink-muted)]">
                  Parties of 9+ automatically route through Manager Approval. Idempotent PostgreSQL allocation prevents double-booking.
                </p>

                <button
                  type="submit"
                  disabled={resSubmitting}
                  className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {resSubmitting ? 'Allocating best-fit table...' : isAr ? 'تأكيد الحجز الفوري' : 'Confirm Reservation'}
                </button>

                {resFeedback && (
                  <div
                    role="status"
                    className={`flex items-start gap-2 rounded-lg border p-3 text-xs font-medium ${
                      resFeedback.type === 'ok'
                        ? 'border-[var(--verified)] bg-[var(--verified-soft)] text-[var(--verified)]'
                        : 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                    }`}
                  >
                    {resFeedback.type === 'ok' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{resFeedback.text}</span>
                  </div>
                )}
              </form>
            ) : (
              <div className="flex h-[500px] flex-col p-4">
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {[
                    isAr ? 'أطباق خالية من المكسرات والجلوتين؟' : 'Nut-free and gluten-free dishes?',
                    isAr ? 'هل تارت تمر ليوا خالي من المكسرات؟' : 'Is Liwa Date Tart nut-free?',
                    isAr ? 'هل توجد طاولة متاحة الساعة 20:00؟' : 'Table availability at 20:00?',
                    isAr ? 'أريد التحدث مع المدير' : 'Speak to duty manager',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendChat(prompt)}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] hover:border-[var(--accent)]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-[var(--accent)] text-white'
                            : 'border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)]'
                        }`}
                      >
                        <p>{m.text}</p>
                        {m.toolUsed && (
                          <p className="mt-1.5 font-mono text-[10px] opacity-75">
                            tool: {m.toolUsed}
                            {m.escalationTicketId ? ` · ticket: ${m.escalationTicketId}` : ''}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={toggleVoice}
                    aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                    className={`rounded-lg border p-2 transition-colors ${
                      listening
                        ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void sendChat();
                    }}
                    placeholder={isAr ? 'اكتب استفسارك...' : 'Ask about allergens, tables, or menu...'}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={chatSending}
                    onClick={() => void sendChat()}
                    aria-label="Send message"
                    className="rounded-lg bg-[var(--accent)] p-2 text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
