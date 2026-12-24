import { query } from '../pg';
import { ensureInitialized } from '../seed';

interface ShiftRow {
  shift_date: string | Date;
  day_of_week: number;
  shift_name: 'lunch' | 'dinner';
  covers: number;
  orders_count: number;
  revenue_fils: number;
  is_synthetic: boolean;
}

export interface ForecastPoint {
  date: string;
  dayOfWeek: number;
  shiftName: 'lunch' | 'dinner';
  predictedCovers: number;
  predictedOrders: number;
  predictedRevenueFils: number;
}

export interface ForecastReport {
  datasetProvenance: 'synthetic_90d_dubai_restaurant';
  isSynthetic: true;
  trainingShifts: number;
  holdoutShifts: number;
  backtestMetrics: {
    overallWapePct: number;
    overallMaeCovers: number;
    lunchWapePct: number;
    dinnerWapePct: number;
  };
  next7Days: ForecastPoint[];
  inventoryPrepAlerts: Array<{
    sku: string;
    name: string;
    stockQty: number;
    reorderLevel: number;
    unit: string;
    status: 'critical' | 'low' | 'healthy';
  }>;
}

function fitDowShiftModel(rows: ShiftRow[]) {
  // Compute day-of-week + shift mean and linear trend slope over the training window
  const buckets = new Map<string, { covers: number[]; orders: number[]; rev: number[] }>();
  for (const r of rows) {
    const key = `${r.day_of_week}:${r.shift_name}`;
    const b = buckets.get(key) ?? { covers: [], orders: [], rev: [] };
    b.covers.push(r.covers);
    b.orders.push(r.orders_count);
    b.rev.push(r.revenue_fils);
    buckets.set(key, b);
  }

  // Recent-vs-early growth factor (last 28 shifts vs first 28 shifts)
  const early = rows.slice(0, Math.min(28, rows.length));
  const recent = rows.slice(-Math.min(28, rows.length));
  const earlyMean = early.reduce((s, r) => s + r.covers, 0) / Math.max(1, early.length);
  const recentMean = recent.reduce((s, r) => s + r.covers, 0) / Math.max(1, recent.length);
  const trendFactor = earlyMean > 0 ? Math.min(1.2, Math.max(0.85, recentMean / earlyMean)) : 1;

  return {
    predict(dow: number, shift: 'lunch' | 'dinner') {
      const b = buckets.get(`${dow}:${shift}`);
      if (!b || b.covers.length === 0) {
        return { covers: shift === 'lunch' ? 40 : 70, orders: shift === 'lunch' ? 18 : 32, revFils: 500_000 };
      }
      // Recency-weighted average (last 4 observations weighted 1.5x)
      const weightedMean = (arr: number[]) => {
        let num = 0;
        let den = 0;
        arr.forEach((v, idx) => {
          const w = idx >= arr.length - 4 ? 1.5 : 1.0;
          num += v * w;
          den += w;
        });
        return num / den;
      };
      const covers = Math.round(weightedMean(b.covers) * (1 + (trendFactor - 1) * 0.25));
      const orders = Math.round(weightedMean(b.orders) * (1 + (trendFactor - 1) * 0.25));
      const revFils = Math.round(weightedMean(b.rev) * (1 + (trendFactor - 1) * 0.25));
      return { covers, orders, revFils };
    },
  };
}

export async function computeDemandForecast(): Promise<ForecastReport> {
  await ensureInitialized();

  const res = await query<ShiftRow>(
    `SELECT shift_date, day_of_week, shift_name, covers, orders_count, revenue_fils, is_synthetic
     FROM historical_shifts
     ORDER BY shift_date ASC, shift_name ASC`,
  );

  const all = res.rows;
  // 76 days (152 shifts) train, last 14 days (28 shifts) holdout backtest
  const holdoutCount = Math.min(28, Math.floor(all.length * 0.2));
  const train = all.slice(0, all.length - holdoutCount);
  const holdout = all.slice(all.length - holdoutCount);

  const backtestModel = fitDowShiftModel(train);
  let totalAbsErr = 0;
  let totalActual = 0;
  let lunchAbsErr = 0;
  let lunchActual = 0;
  let dinnerAbsErr = 0;
  let dinnerActual = 0;

  for (const h of holdout) {
    const pred = backtestModel.predict(h.day_of_week, h.shift_name);
    const err = Math.abs(h.covers - pred.covers);
    totalAbsErr += err;
    totalActual += h.covers;
    if (h.shift_name === 'lunch') {
      lunchAbsErr += err;
      lunchActual += h.covers;
    } else {
      dinnerAbsErr += err;
      dinnerActual += h.covers;
    }
  }

  // Fit on full 90 days for forward 7-day forecast
  const fullModel = fitDowShiftModel(all);
  const lastDate = all.length > 0 ? new Date(all[all.length - 1].shift_date) : new Date('2026-12-23T00:00:00Z');
  const next7Days: ForecastPoint[] = [];

  for (let i = 1; i <= 7; i++) {
    const d = new Date(lastDate.getTime() + i * 86_400_000);
    const dateStr = d.toISOString().slice(0, 10);
    const dow = d.getUTCDay();
    for (const shift of ['lunch', 'dinner'] as const) {
      const pred = fullModel.predict(dow, shift);
      next7Days.push({
        date: dateStr,
        dayOfWeek: dow,
        shiftName: shift,
        predictedCovers: pred.covers,
        predictedOrders: pred.orders,
        predictedRevenueFils: pred.revFils,
      });
    }
  }

  const invRes = await query<{ sku: string; name: string; stock_qty: string; reorder_level: string; unit: string }>(
    `SELECT sku, name, stock_qty, reorder_level, unit FROM inventory_items ORDER BY (stock_qty / NULLIF(reorder_level, 0)) ASC`,
  );

  const inventoryPrepAlerts = invRes.rows.map((row) => {
    const stockQty = Number(row.stock_qty);
    const reorderLevel = Number(row.reorder_level);
    const status: 'critical' | 'low' | 'healthy' =
      stockQty <= reorderLevel ? 'critical' : stockQty <= reorderLevel * 1.6 ? 'low' : 'healthy';
    return {
      sku: row.sku,
      name: row.name,
      stockQty,
      reorderLevel,
      unit: row.unit,
      status,
    };
  });

  return {
    datasetProvenance: 'synthetic_90d_dubai_restaurant',
    isSynthetic: true,
    trainingShifts: train.length,
    holdoutShifts: holdout.length,
    backtestMetrics: {
      overallWapePct: totalActual > 0 ? Number(((totalAbsErr / totalActual) * 100).toFixed(2)) : 0,
      overallMaeCovers: holdout.length > 0 ? Number((totalAbsErr / holdout.length).toFixed(2)) : 0,
      lunchWapePct: lunchActual > 0 ? Number(((lunchAbsErr / lunchActual) * 100).toFixed(2)) : 0,
      dinnerWapePct: dinnerActual > 0 ? Number(((dinnerAbsErr / dinnerActual) * 100).toFixed(2)) : 0,
    },
    next7Days,
    inventoryPrepAlerts,
  };
}
