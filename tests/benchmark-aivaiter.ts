import { performance } from 'node:perf_hooks';
import { query } from '../src/lib/pg';
import { ensureInitialized } from '../src/lib/seed';

const BASE = 'http://127.0.0.1:3005';
const MANAGER_HEADERS = {
  'Content-Type': 'application/json',
  'x-staff-token': 'aivaiter-demo-manager',
};
const HOST_HEADERS = {
  'Content-Type': 'application/json',
  'x-staff-token': 'aivaiter-demo-host',
};

function pct(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return Number(s[idx].toFixed(2));
}

async function timedFetch(url: string, init?: RequestInit) {
  const t0 = performance.now();
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, ms: performance.now() - t0 };
}

async function computeForecastBaselines() {
  await ensureInitialized();
  const res = await query<{ service_date: string; shift: string; covers: number }>(
    `SELECT shift_date::text AS service_date, shift_name AS shift, covers
     FROM historical_shifts
     ORDER BY shift_date ASC, shift_name ASC`,
  );
  const rows = res.rows;
  const holdoutCount = Math.min(28, Math.floor(rows.length * 0.2));
  const splitIdx = rows.length - holdoutCount; // exact 152 train / 28 holdout matching forecasting.ts
  const train = rows.slice(0, splitIdx);
  const holdout = rows.slice(splitIdx);

  // Baseline 1: Global mean per shift
  const shiftMean = new Map<string, number>();
  for (const sh of ['lunch', 'dinner']) {
    const sub = train.filter((r) => r.shift === sh);
    shiftMean.set(sh, sub.reduce((a, b) => a + b.covers, 0) / Math.max(1, sub.length));
  }
  let meanAbsErr = 0;
  let actualSum = 0;
  for (const h of holdout) {
    actualSum += h.covers;
    meanAbsErr += Math.abs(h.covers - (shiftMean.get(h.shift) ?? 0));
  }

  // Baseline 2: Naive lag-1 same-shift persistence
  let naiveAbsErr = 0;
  const lastByShift = new Map<string, number>();
  for (const r of train) lastByShift.set(r.shift, r.covers);
  for (const h of holdout) {
    const pred = lastByShift.get(h.shift) ?? 0;
    naiveAbsErr += Math.abs(h.covers - pred);
    lastByShift.set(h.shift, h.covers);
  }

  return {
    totalShifts: rows.length,
    trainShifts: train.length,
    holdoutShifts: holdout.length,
    globalShiftMeanBaseline: {
      wapePct: Number(((meanAbsErr / actualSum) * 100).toFixed(2)),
      maeCovers: Number((meanAbsErr / holdout.length).toFixed(2)),
    },
    naiveLag1Baseline: {
      wapePct: Number(((naiveAbsErr / actualSum) * 100).toFixed(2)),
      maeCovers: Number((naiveAbsErr / holdout.length).toFixed(2)),
    },
  };
}

async function main() {
  // Reset clean synthetic state via API
  await timedFetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: MANAGER_HEADERS });

  // 1. API Latency Benchmark (N=30 each across /api/menu, /api/floor, /api/chat)
  const menuMs: number[] = [];
  const floorMs: number[] = [];
  const chatMs: number[] = [];

  for (let i = 0; i < 30; i++) {
    const m = await timedFetch(`${BASE}/api/menu`);
    if (m.status === 200) menuMs.push(m.ms);

    const f = await timedFetch(`${BASE}/api/floor?date=2026-12-24&time=20:00`);
    if (f.status === 200) floorMs.push(f.ms);

    const c = await timedFetch(`${BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: i % 2 === 0 ? 'Show nut-free chef verified dishes' : 'ما هي الأطباق الخالية من المكسرات؟',
      }),
    });
    if (c.status === 200) chatMs.push(c.ms);
  }

  // 2. Security & Write-Path Guard Verification over HTTP
  const pubFloor = await timedFetch(`${BASE}/api/floor?date=2026-12-24&time=20:00`);
  const pubLeaked = (pubFloor.json.tables || []).some((t: { reservation: unknown }) => t.reservation !== null);
  const staffFloor = await timedFetch(`${BASE}/api/floor?date=2026-12-24&time=20:00`, { headers: MANAGER_HEADERS });
  const staffHasRes = (staffFloor.json.tables || []).some((t: { reservation: unknown }) => t.reservation !== null);

  const unauthDiscount = await timedFetch(`${BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tableCode: 'T1',
      guestName: 'Bench Guest',
      items: [{ sku: 'SIG-BIRYANI', quantity: 1 }],
      discountFils: 5000,
    }),
  });

  // 3. Concurrent HTTP reservation booking test (15 parallel 4-top requests on 2026-12-28 20:00)
  const tConc = performance.now();
  const concBookings = await Promise.all(
    Array.from({ length: 15 }, (_, idx) =>
      timedFetch(`${BASE}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: `Bench Guest ${idx + 1}`,
          guestPhone: `+9715000001${String(idx).padStart(2, '0')}`,
          date: '2026-12-28',
          time: '20:00',
          partySize: 4,
          idempotencyKey: `bench-conc-${Date.now()}-${idx}`,
        }),
      }),
    ),
  );
  const concWallMs = performance.now() - tConc;
  const booked201 = concBookings.filter((r) => r.status === 201).length;
  const conflict409 = concBookings.filter((r) => r.status === 409).length;

  // 4. Duplicate order prevention via Idempotency-Key
  const ordKey = `bench-ord-${Date.now()}`;
  const o1 = await timedFetch(`${BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': ordKey },
    body: JSON.stringify({ tableCode: 'T2', guestName: 'Idem Guest', items: [{ sku: 'SIG-BIRYANI', quantity: 1 }] }),
  });
  const o2 = await timedFetch(`${BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': ordKey },
    body: JSON.stringify({ tableCode: 'T2', guestName: 'Idem Guest', items: [{ sku: 'SIG-BIRYANI', quantity: 1 }] }),
  });

  // 5. Large-party host PATCH bypass blocked (403) + cancel blocks revival (409)
  const lp = await timedFetch(`${BASE}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      guestName: 'Large Party Bench',
      guestPhone: '+971501112233',
      date: '2026-12-29',
      time: '20:00',
      partySize: 10,
      idempotencyKey: `bench-lp-${Date.now()}`,
    }),
  });
  const lpId = lp.json.booking?.id;
  const lpApprovalCode = lp.json.approvalCode;
  const hostBypass = await timedFetch(`${BASE}/api/bookings`, {
    method: 'PATCH',
    headers: HOST_HEADERS,
    body: JSON.stringify({ id: lpId, status: 'confirmed' }),
  });
  const hostCancel = await timedFetch(`${BASE}/api/bookings`, {
    method: 'PATCH',
    headers: HOST_HEADERS,
    body: JSON.stringify({ id: lpId, status: 'cancelled' }),
  });
  const reviveAttempt = await timedFetch(`${BASE}/api/approvals`, {
    method: 'POST',
    headers: MANAGER_HEADERS,
    body: JSON.stringify({ approvalCode: lpApprovalCode, decision: 'approved' }),
  });

  // 6. Forecast model vs naive baselines
  const forecastApi = await timedFetch(`${BASE}/api/forecast`, { headers: MANAGER_HEADERS });
  const baselines = await computeForecastBaselines();

  // 7. Health & Audit Integrity
  const health = await timedFetch(`${BASE}/api/health`);

  // Reset back to clean seed after benchmark
  await timedFetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: MANAGER_HEADERS });

  console.log(
    JSON.stringify(
      {
        httpLatency: {
          menu: { n: menuMs.length, p50Ms: pct(menuMs, 50), p95Ms: pct(menuMs, 95), throughputRps: Number((menuMs.length / (menuMs.reduce((a, b) => a + b, 0) / 1000)).toFixed(1)) },
          floor: { n: floorMs.length, p50Ms: pct(floorMs, 50), p95Ms: pct(floorMs, 95) },
          chatAllergen: { n: chatMs.length, p50Ms: pct(chatMs, 50), p95Ms: pct(chatMs, 95) },
        },
        securityGuards: {
          publicFloorLeakedPii: pubLeaked,
          staffFloorHasReservations: staffHasRes,
          unauthorizedDiscountStatus: unauthDiscount.status,
          hostLargePartyBypassStatus: hostBypass.status,
          cancelledReservationRevivalStatus: reviveAttempt.status,
          hostCancelStatus: hostCancel.status,
        },
        concurrencyAndIdempotency: {
          parallel4TopRequests: 15,
          allocated201: booked201,
          rejected409: conflict409,
          wallMs: Number(concWallMs.toFixed(2)),
          throughputRps: Number((15 / (concWallMs / 1000)).toFixed(1)),
          duplicateOrderPrevented: o1.status === 201 && o2.status === 200 && o2.json.idempotentReplay === true && o1.json.order?.reference === o2.json.order?.reference,
        },
        forecastComparison: {
          datasetProvenance: forecastApi.json.datasetProvenance,
          seed: 20261224,
          dowShiftModel: {
            wapePct: forecastApi.json.backtestMetrics?.overallWapePct,
            maeCovers: forecastApi.json.backtestMetrics?.overallMaeCovers,
            lunchWapePct: forecastApi.json.backtestMetrics?.lunchWapePct,
            dinnerWapePct: forecastApi.json.backtestMetrics?.dinnerWapePct,
          },
          ...baselines,
        },
        databaseIntegrity: {
          auditChainValid: health.json.auditChainValid,
          auditEntries: health.json.auditEntries,
        },
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
