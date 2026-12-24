'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Map as MapIcon,
  CalendarCheck,
  ChefHat,
  Package,
  ShieldAlert,
  Webhook,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { useAppContext } from './AppProviders';
import { formatAed } from '@/lib/money';

type OpsTab = 'overview' | 'floor' | 'reservations' | 'kds' | 'inventory' | 'approvals' | 'pos';
type DemoRole = 'manager' | 'host' | 'kitchen' | 'staff';

const ROLE_TOKENS: Record<DemoRole, string> = {
  manager: 'aivaiter-demo-manager',
  host: 'aivaiter-demo-host',
  kitchen: 'aivaiter-demo-kitchen',
  staff: 'aivaiter-demo-staff',
};

interface AnalyticsData {
  reservations: {
    total: number;
    confirmed: number;
    pendingApproval: number;
    cancelled: number;
    activeCovers: number;
    allocatedSeats: number;
    tablePackingEfficiencyPct: number;
  };
  orders: {
    total: number;
    activeInKitchen: number;
    served: number;
    revenueFils: number;
    avgOrderFils: number;
  };
  menu: { totalItems: number; allergenVerified: number; allergenUnverified: number };
  inventory: { totalIngredients: number; lowStockCount: number };
  escalations: { open: number; highPriorityOpen: number };
  approvals: { pending: number; approved: number; rejected: number };
  pos: { totalEvents: number; delivered: number; deadLetter: number };
  auditChain: { valid: boolean; checkedCount: number; brokenAtId: string | null };
}

interface FloorData {
  slotIso: string;
  totalSeats: number;
  occupiedSeats: number;
  freeSeats: number;
  seatedGuests: number;
  seatUtilizationPct: number;
  tables: Array<{
    id: number;
    code: string;
    zone: string;
    capacity: number;
    combinable_group: string | null;
    occupied: boolean;
    reservation: { reference: string; guestName: string; partySize: number; status: string } | null;
  }>;
}

interface ReservationRow {
  id: number;
  reference: string;
  guest_name: string;
  guest_phone: string;
  date: string;
  time: string;
  slot_iso: string;
  party_size: number;
  table_codes: string[];
  allocated_seats: number;
  dietary_notes: string | null;
  status: string;
}

interface OrderRow {
  id: number;
  reference: string;
  table_code: string | null;
  guest_name: string | null;
  total_fils: number;
  status: string;
  pos_sync_status: string;
  created_at: string;
  items: Array<{ item_name: string; quantity: number; line_total_fils: number }>;
}

interface InventoryRow {
  id: number;
  sku: string;
  name: string;
  unit: string;
  stock_qty: string;
  reorder_level: string;
  unit_cost_fils: number;
}

interface ForecastData {
  datasetProvenance: string;
  trainingShifts: number;
  holdoutShifts: number;
  backtestMetrics: {
    overallWapePct: number;
    overallMaeCovers: number;
    lunchWapePct: number;
    dinnerWapePct: number;
  };
  next7Days: Array<{
    date: string;
    shiftName: string;
    predictedCovers: number;
    predictedOrders: number;
    predictedRevenueFils: number;
  }>;
}

interface ApprovalRow {
  id: number;
  approval_code: string;
  action_type: string;
  entity_type: string;
  entity_id: string;
  requested_by: string;
  status: string;
  decided_by: string | null;
  payload: Record<string, unknown>;
}

interface EscalationRow {
  ticket_id: string;
  category: string;
  priority: string;
  guest_name: string;
  reason: string;
  status: string;
  assigned_to: string | null;
}

interface PosEventRow {
  event_id: string;
  event_type: string;
  status: string;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  created_at: string;
}

interface AuditLogRow {
  id: string;
  event_type: string;
  actor_id: string;
  actor_role: string;
  entity_type: string;
  entity_id: string;
  entry_hash: string;
  created_at: string;
}

export function OpsDashboard() {
  const { lang } = useAppContext();
  const isAr = lang === 'ar';

  const [tab, setTab] = useState<OpsTab>('overview');
  const [role, setRole] = useState<DemoRole>('manager');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [floorDate, setFloorDate] = useState('2026-12-24');
  const [floorTime, setFloorTime] = useState('20:00');
  const [resSearch, setResSearch] = useState('');
  const [resStatusFilter, setResStatusFilter] = useState('all');

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [floor, setFloor] = useState<FloorData | null>(null);
  const [bookings, setBookings] = useState<ReservationRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [escalations, setEscalations] = useState<EscalationRow[]>([]);
  const [posEvents, setPosEvents] = useState<PosEventRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [posDenied, setPosDenied] = useState(false);
  const [auditDenied, setAuditDenied] = useState(false);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      'x-staff-token': ROLE_TOKENS[role],
    }),
    [role],
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchWithStatus = async <T,>(url: string): Promise<{ data: T | null; status: number }> => {
        const res = await fetch(url, { headers: authHeaders });
        if (!res.ok) return { data: null, status: res.status };
        return { data: (await res.json()) as T, status: res.status };
      };

      const fetchJson = async <T,>(url: string): Promise<T | null> => {
        const { data } = await fetchWithStatus<T>(url);
        return data;
      };

      const [a, f, b, o, inv, fc, app, esc, posRes, audRes] = await Promise.all([
        fetchJson<AnalyticsData>('/api/analytics'),
        fetchJson<FloorData>(`/api/floor?date=${encodeURIComponent(floorDate)}&time=${encodeURIComponent(floorTime)}`),
        fetchJson<{ bookings: ReservationRow[] }>('/api/bookings'),
        fetchJson<{ orders: OrderRow[] }>('/api/orders'),
        fetchJson<{ items: InventoryRow[] }>('/api/inventory'),
        fetchJson<ForecastData>('/api/forecast'),
        fetchJson<{ approvals: ApprovalRow[] }>('/api/approvals'),
        fetchJson<{ escalations: EscalationRow[] }>('/api/escalations'),
        fetchWithStatus<{ events: PosEventRow[] }>('/api/pos'),
        fetchWithStatus<{ logs: AuditLogRow[] }>('/api/audit'),
      ]);

      setAnalytics(a);
      setFloor(f);
      setBookings(b?.bookings ?? []);
      setOrders(o?.orders ?? []);
      setInventory(inv?.items ?? []);
      setForecast(fc);
      setApprovals(app?.approvals ?? []);
      setEscalations(esc?.escalations ?? []);
      setPosDenied(posRes.status === 401 || posRes.status === 403);
      setAuditDenied(audRes.status === 401 || audRes.status === 403);
      setPosEvents(posRes.data?.events ?? []);
      setAuditLogs(audRes.data?.logs ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to refresh operations data');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, floorDate, floorTime]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const mutate = async (url: string, method: string, body?: Record<string, unknown>, okMsg?: string) => {
    setBanner(null);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(json.error || `Request failed (${res.status})`);
      } else {
        setBanner(okMsg || json.message || 'Updated successfully.');
        await refreshAll();
      }
    } catch {
      setError('Network error performing action.');
    }
  };

  const filteredBookings = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (resStatusFilter !== 'all' && b.status !== resStatusFilter) return false;
      if (!q) return true;
      return `${b.reference} ${b.guest_name} ${b.guest_phone} ${(b.table_codes || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, resSearch, resStatusFilter]);

  const tabs: Array<{ id: OpsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: isAr ? 'نظرة عامة' : 'Overview', icon: Activity },
    { id: 'floor', label: isAr ? 'تخصيص الطاولات' : 'Floor & Tables', icon: MapIcon },
    { id: 'reservations', label: isAr ? 'الحجوزات' : 'Reservations', icon: CalendarCheck },
    { id: 'kds', label: isAr ? 'شاشة المطبخ' : 'Kitchen (KDS)', icon: ChefHat },
    { id: 'inventory', label: isAr ? 'المخزون والتنبؤ' : 'Inventory & Forecast', icon: Package },
    { id: 'approvals', label: isAr ? 'الموافقات والتصعيد' : 'Approvals & Alerts', icon: ShieldAlert },
    { id: 'pos', label: isAr ? 'نقاط البيع والتدقيق' : 'POS & Audit Chain', icon: Webhook },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header Controls */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-center">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
            {isAr ? 'مركز العمليات · PostgreSQL 16' : 'Operations Command Center · PostgreSQL 16'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[var(--ink)]">
            {isAr ? 'إدارة المطعم اللحظية' : 'Live Hospitality Operations'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
            <span className="text-[var(--ink-muted)]">RBAC Role:</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as DemoRole)}
              className="bg-transparent font-mono font-semibold text-[var(--ink)] focus:outline-none"
            >
              <option value="manager">Manager (Full)</option>
              <option value="host">Host (Floor/Bookings)</option>
              <option value="kitchen">Kitchen (KDS/Stock)</option>
              <option value="staff">Staff (Read/Escalate)</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {role === 'manager' && (
            <button
              type="button"
              onClick={() => void mutate('/api/demo/reset', 'POST', {}, 'Synthetic dataset reset to clean seed state.')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Seed</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}
      {banner && (
        <div role="status" className="mb-4 rounded-xl border border-[var(--verified)] bg-[var(--verified-soft)] px-4 py-3 text-xs font-medium text-[var(--verified)]">
          {banner}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[var(--ink)] text-[var(--surface)]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Active Covers / Packing',
                value: `${analytics.reservations.activeCovers} guests`,
                sub: `${analytics.reservations.tablePackingEfficiencyPct}% seat efficiency (${analytics.reservations.confirmed} confirmed)`,
              },
              {
                label: 'Order Revenue (Integer Fils)',
                value: formatAed(analytics.orders.revenueFils),
                sub: `${analytics.orders.activeInKitchen} in kitchen · ${analytics.orders.served} served`,
              },
              {
                label: 'Allergen Safety Registry',
                value: `${analytics.menu.allergenVerified}/${analytics.menu.totalItems} verified`,
                sub: `${analytics.menu.allergenUnverified} unverified (refused for guarantees)`,
              },
              {
                label: 'SHA-256 Audit Chain',
                value: analytics.auditChain.valid ? 'VERIFIED' : 'BROKEN',
                sub: `${analytics.auditChain.checkedCount} tamper-evident entries`,
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <p className="text-xs font-medium text-[var(--ink-muted)]">{card.label}</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ink)]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Escalations Queue
              </p>
              <p className="mt-2 font-mono text-xl font-semibold text-[var(--ink)]">
                {analytics.escalations.open} open ({analytics.escalations.highPriorityOpen} high priority)
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Manager Approvals
              </p>
              <p className="mt-2 font-mono text-xl font-semibold text-[var(--ink)]">
                {analytics.approvals.pending} pending · {analytics.approvals.approved} approved
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Simulated POS Outbox
              </p>
              <p className="mt-2 font-mono text-xl font-semibold text-[var(--ink)]">
                {analytics.pos.delivered}/{analytics.pos.totalEvents} delivered ({analytics.pos.deadLetter} DLQ)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. FLOOR & TABLE ALLOCATION */}
      {tab === 'floor' && floor && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={floorDate}
                onChange={(e) => setFloorDate(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-xs"
              />
              <select
                value={floorTime}
                onChange={(e) => setFloorTime(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-xs"
              >
                {['12:30', '13:30', '19:00', '19:30', '20:00', '20:30', '21:00'].map((t) => (
                  <option key={t} value={t}>
                    {t} (+04:00)
                  </option>
                ))}
              </select>
            </div>
            <div className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              Free seats: <strong className="text-[var(--ink)]">{floor.freeSeats}/{floor.totalSeats}</strong> · Utilization:{' '}
              <strong className="text-[var(--accent)]">{floor.seatUtilizationPct}%</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {floor.tables.map((t) => (
              <div
                key={t.code}
                className={`rounded-xl border p-4 ${
                  t.occupied
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-bold text-[var(--ink)]">{t.code}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      t.occupied
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--verified-soft)] text-[var(--verified)]'
                    }`}
                  >
                    {t.occupied ? 'Occupied' : 'Open'}
                  </span>
                </div>
                <p className="mt-1 text-xs capitalize text-[var(--ink-muted)]">
                  {t.zone.replace('_', ' ')} · {t.capacity} seats
                  {t.combinable_group ? ` · Group ${t.combinable_group}` : ''}
                </p>
                {t.reservation && (
                  <div className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[11px]">
                    <p className="font-semibold text-[var(--ink)]">{t.reservation.guestName}</p>
                    <p className="font-mono text-[var(--ink-muted)]">
                      {t.reservation.reference} · {t.reservation.partySize} pax ({t.reservation.status})
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. RESERVATIONS */}
      {tab === 'reservations' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Filter by reference, guest, phone, or table code..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pr-3 pl-9 text-xs"
              />
            </div>
            <select
              value={resStatusFilter}
              onChange={(e) => setResStatusFilter(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="confirmed">Confirmed</option>
              <option value="seated">Seated</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] font-mono uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Guest</th>
                  <th className="px-4 py-3">Slot (+04:00)</th>
                  <th className="px-4 py-3">Tables</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[var(--ink-muted)]">
                      No reservations match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{b.reference}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--ink)]">{b.guest_name}</div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">{b.guest_phone}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {b.date} {b.time} ({b.party_size} pax)
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {(b.table_codes || []).join(' + ')} ({b.allocated_seats} seats)
                      </td>
                      <td className="px-4 py-3 font-mono uppercase">{b.status}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => void mutate('/api/bookings', 'PATCH', { id: b.id, status: 'seated' })}
                              className="rounded border border-[var(--border)] px-2 py-1 text-[11px] hover:bg-[var(--surface-muted)]"
                            >
                              Seat
                            </button>
                          )}
                          {b.status === 'seated' && (
                            <button
                              type="button"
                              onClick={() => void mutate('/api/bookings', 'PATCH', { id: b.id, status: 'completed' })}
                              className="rounded border border-[var(--border)] px-2 py-1 text-[11px] hover:bg-[var(--surface-muted)]"
                            >
                              Complete
                            </button>
                          )}
                          {b.status !== 'cancelled' && b.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => void mutate('/api/bookings', 'PATCH', { id: b.id, status: 'cancelled' })}
                              className="rounded border border-[var(--danger)] px-2 py-1 text-[11px] text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. KITCHEN DISPLAY SYSTEM (KDS) */}
      {tab === 'kds' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orders.length === 0 ? (
            <div className="col-span-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
              No orders in queue yet. Place a validated order from the Guest Concierge or Table QR view to see live KDS transitions.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold">{o.reference}</span>
                  <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase">
                    {o.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Table {o.table_code || 'N/A'} · {o.guest_name || 'Guest'} · POS: {o.pos_sync_status}
                </p>
                <ul className="mt-3 space-y-1 border-y border-[var(--border)] py-2 text-xs">
                  {o.items.map((it, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>
                        {it.quantity}× {it.item_name}
                      </span>
                      <span className="font-mono tabular-nums">{formatAed(it.line_total_fils)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                  <span>Total (incl. VAT)</span>
                  <span className="font-mono tabular-nums">{formatAed(o.total_fils)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {o.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => void mutate('/api/orders', 'PATCH', { id: o.id, status: 'accepted' })}
                      className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Accept
                    </button>
                  )}
                  {o.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => void mutate('/api/orders', 'PATCH', { id: o.id, status: 'preparing' })}
                      className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Start Preparing
                    </button>
                  )}
                  {o.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => void mutate('/api/orders', 'PATCH', { id: o.id, status: 'ready' })}
                      className="rounded-lg bg-[var(--verified)] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Mark Ready
                    </button>
                  )}
                  {o.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => void mutate('/api/orders', 'PATCH', { id: o.id, status: 'served' })}
                      className="rounded-lg bg-[var(--ink)] px-2.5 py-1 text-xs font-semibold text-[var(--surface)]"
                    >
                      Served
                    </button>
                  )}
                  {(o.status === 'new' || o.status === 'accepted') && (
                    <button
                      type="button"
                      onClick={() =>
                        void mutate('/api/orders', 'PATCH', { id: o.id, status: 'cancelled', notes: 'Cancelled pre-prep' })
                      }
                      className="rounded-lg border border-[var(--danger)] px-2.5 py-1 text-xs text-[var(--danger)]"
                    >
                      Cancel & Restock
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. INVENTORY & 90-DAY DEMAND FORECAST */}
      {tab === 'inventory' && (
        <div className="space-y-6">
          {forecast && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    90-Day Synthetic Demand Forecast (7-Day Projection)
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Provenance: <code className="font-mono">{forecast.datasetProvenance}</code> · Backtest ({forecast.trainingShifts} train / {forecast.holdoutShifts} holdout shifts)
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums">
                  <span className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5">
                    Overall WAPE: <strong>{forecast.backtestMetrics.overallWapePct}%</strong>
                  </span>
                  <span className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5">
                    MAE: <strong>{forecast.backtestMetrics.overallMaeCovers} covers</strong>
                  </span>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] font-mono uppercase text-[var(--ink-muted)]">
                    <tr>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Shift</th>
                      <th className="py-2 pr-4">Predicted Covers</th>
                      <th className="py-2 pr-4">Predicted Orders</th>
                      <th className="py-2">Est. Revenue (Synthetic)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] font-mono tabular-nums">
                    {forecast.next7Days.slice(0, 10).map((f) => (
                      <tr key={`${f.date}-${f.shiftName}`}>
                        <td className="py-2 pr-4">{f.date}</td>
                        <td className="py-2 pr-4 capitalize">{f.shiftName}</td>
                        <td className="py-2 pr-4">{f.predictedCovers}</td>
                        <td className="py-2 pr-4">{f.predictedOrders}</td>
                        <td className="py-2">{formatAed(f.predictedRevenueFils)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] font-mono uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Reorder Level</th>
                  <th className="px-4 py-3">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {inventory.map((inv) => {
                  const low = Number(inv.stock_qty) <= Number(inv.reorder_level);
                  return (
                    <tr key={inv.sku}>
                      <td className="px-4 py-3 font-mono">{inv.sku}</td>
                      <td className="px-4 py-3 font-medium">{inv.name}</td>
                      <td className={`px-4 py-3 font-mono font-semibold tabular-nums ${low ? 'text-[var(--danger)]' : ''}`}>
                        {Number(inv.stock_qty).toFixed(2)} {inv.unit}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[var(--ink-muted)]">
                        {Number(inv.reorder_level).toFixed(2)} {inv.unit}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            void mutate('/api/inventory', 'POST', {
                              sku: inv.sku,
                              deltaQty: 5,
                              reason: 'dashboard_restock',
                            })
                          }
                          className="rounded border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--surface-muted)]"
                        >
                          +5 {inv.unit}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. MANAGER APPROVALS & ESCALATIONS */}
      {tab === 'approvals' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-2xl font-semibold">Manager Approvals (No Self-Approval)</h2>
            {approvals.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No approval records.</p>
            ) : (
              approvals.map((a) => (
                <div key={a.approval_code} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">{a.approval_code}</span>
                    <span className="font-mono uppercase text-[var(--accent)]">{a.status}</span>
                  </div>
                  <p className="mt-1 font-medium">
                    {a.action_type} · {a.entity_type} ({a.entity_id})
                  </p>
                  <p className="text-[var(--ink-muted)]">Requested by: {a.requested_by}</p>
                  {a.status === 'pending' && role === 'manager' && (
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void mutate('/api/approvals', 'POST', {
                            approvalCode: a.approval_code,
                            decision: 'approved',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--verified)] px-3 py-1 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void mutate('/api/approvals', 'POST', {
                            approvalCode: a.approval_code,
                            decision: 'rejected',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--danger)] px-3 py-1 text-xs font-semibold text-[var(--danger)]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-2xl font-semibold">Guest & Allergen Escalations</h2>
            {escalations.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No escalations.</p>
            ) : (
              escalations.map((e) => (
                <div key={e.ticket_id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">{e.ticket_id}</span>
                    <span className="inline-flex items-center gap-1 font-mono uppercase text-[var(--danger)]">
                      {e.priority === 'high' && <AlertTriangle className="h-3 w-3" />}
                      {e.category} · {e.status}
                    </span>
                  </div>
                  <p className="mt-1 font-medium">{e.guest_name}</p>
                  <p className="mt-0.5 text-[var(--ink-muted)]">{e.reason}</p>
                  {e.status !== 'resolved' && (
                    <div className="mt-2.5 flex gap-2">
                      {e.status === 'open' && (
                        <button
                          type="button"
                          onClick={() =>
                            void mutate('/api/escalations', 'PATCH', {
                              ticketId: e.ticket_id,
                              status: 'acknowledged',
                            })
                          }
                          className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--surface-muted)]"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void mutate('/api/escalations', 'PATCH', {
                            ticketId: e.ticket_id,
                            status: 'resolved',
                            resolutionNotes: 'Verified directly with guest & kitchen',
                          })
                        }
                        className="rounded-lg bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[var(--surface)]"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* 7. SIMULATED POS & SHA-256 AUDIT CHAIN */}
      {tab === 'pos' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  {isAr ? 'صندوق صادر نقطة البيع المحاكى (POS)' : 'Simulated POS Integration Outbox'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {isAr
                    ? 'يستخدم تسليم صندوق صادر PostgreSQL مع SKIP LOCKED وحقن أعطال حتمي وإعادة المحاولة وإعادة تشغيل قائمة الرسائل الفاشلة.'
                    : 'Uses PostgreSQL SKIP LOCKED outbox delivery with deterministic failure injection, retry, and dead-letter replay.'}
                </p>
              </div>
              {role === 'manager' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void mutate(
                        '/api/pos',
                        'POST',
                        { action: 'dispatch' },
                        isAr ? 'تم إرسال أحداث نقطة البيع المعلقة.' : 'Dispatched pending POS events.',
                      )
                    }
                    className="rounded-lg bg-[var(--verified)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {isAr ? 'إرسال المعلّق' : 'Dispatch Pending'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void mutate(
                        '/api/pos',
                        'POST',
                        { action: 'simulate_failure' },
                        isAr ? 'تم حقن مهلة 504 محاكاة لنقطة البيع.' : 'Injected simulated POS 504 timeout.',
                      )
                    }
                    className="rounded-lg border border-[var(--danger)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)]"
                  >
                    {isAr ? 'حقن عطل 504' : 'Inject 504 Failure'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {posDenied ? (
                <p className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                  {isAr
                    ? 'الوصول مقيد (HTTP 403): يتطلب عرض صندوق صادر نقطة البيع صلاحية المدير أو المطبخ.'
                    : 'Access restricted (HTTP 403): Viewing the POS outbox requires Manager or Kitchen role.'}
                </p>
              ) : posEvents.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  {isAr
                    ? 'لا توجد أحداث في صندوق صادر نقطة البيع بعد (أنشئ طلباً لإدراج حدث).'
                    : 'No POS outbox events yet (place an order to enqueue one).'}
                </p>
              ) : (
                posEvents.map((ev) => (
                  <div key={ev.event_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                    <div>
                      <span className="font-mono font-semibold">{ev.event_id}</span> · {ev.event_type} ·{' '}
                      {isAr ? 'المحاولات:' : 'attempts:'}{' '}
                      <span className="font-mono">{ev.attempts}/{ev.max_attempts}</span>
                      {ev.last_error && <p className="text-[var(--danger)]">{ev.last_error}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono uppercase">{ev.status}</span>
                      {ev.status === 'dead_letter' && role === 'manager' && (
                        <button
                          type="button"
                          onClick={() => void mutate('/api/pos', 'POST', { action: 'replay', eventId: ev.event_id })}
                          className="rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          {isAr ? 'إعادة تشغيل الفاشل' : 'Replay DLQ'}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-2xl font-semibold">
              {isAr ? 'سجل التدقيق التشغيلي المحمي بـ SHA-256' : 'SHA-256 Operational Audit Trail'}
            </h2>
            {auditDenied ? (
              <p className="mt-3 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                {isAr
                  ? 'الوصول مقيد (HTTP 403): يتطلب عرض سجل التدقيق التشغيلي صلاحية المدير.'
                  : 'Access restricted (HTTP 403): Viewing the SHA-256 operational audit trail requires Manager role.'}
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs rtl:text-right">
                  <thead className="border-b border-[var(--border)] font-mono uppercase text-[var(--ink-muted)]">
                    <tr>
                      <th className="py-2 pr-3 rtl:pl-3 rtl:pr-0">{isAr ? 'المعرّف' : 'ID'}</th>
                      <th className="py-2 pr-3 rtl:pl-3 rtl:pr-0">{isAr ? 'الحدث' : 'Event'}</th>
                      <th className="py-2 pr-3 rtl:pl-3 rtl:pr-0">{isAr ? 'المنفّذ' : 'Actor'}</th>
                      <th className="py-2 pr-3 rtl:pl-3 rtl:pr-0">{isAr ? 'الكيان' : 'Entity'}</th>
                      <th className="py-2">{isAr ? 'بصمة SHA-256' : 'SHA-256 Hash'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] font-mono">
                    {auditLogs.slice(0, 20).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 rtl:pl-3 rtl:pr-0">#{log.id}</td>
                        <td className="py-2 pr-3 rtl:pl-3 rtl:pr-0">{log.event_type}</td>
                        <td className="py-2 pr-3 rtl:pl-3 rtl:pr-0">
                          {log.actor_id} ({log.actor_role})
                        </td>
                        <td className="py-2 pr-3 rtl:pl-3 rtl:pr-0">
                          {log.entity_type}:{log.entity_id}
                        </td>
                        <td className="py-2 text-[11px] text-[var(--ink-muted)]">{log.entry_hash.slice(0, 20)}…</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
