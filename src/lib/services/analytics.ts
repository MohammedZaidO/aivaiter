import { query } from '../pg';
import { verifyAuditChain } from '../audit';
import { ensureInitialized } from '../seed';

export async function getOperationalAnalytics() {
  await ensureInitialized();

  const [resStats, orderStats, menuStats, invStats, escStats, appStats, posStats, auditChain] =
    await Promise.all([
      query<{
        total_reservations: string;
        confirmed_count: string;
        pending_approval_count: string;
        cancelled_count: string;
        total_covers: string;
        total_allocated_seats: string;
      }>(`
        SELECT
          COUNT(*) as total_reservations,
          COUNT(*) FILTER (WHERE status IN ('confirmed', 'seated', 'completed')) as confirmed_count,
          COUNT(*) FILTER (WHERE status = 'pending_approval') as pending_approval_count,
          COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_count,
          COALESCE(SUM(party_size) FILTER (WHERE status NOT IN ('cancelled', 'no_show')), 0) as total_covers,
          COALESCE(SUM(allocated_seats) FILTER (WHERE status NOT IN ('cancelled', 'no_show')), 0) as total_allocated_seats
        FROM reservations
      `),
      query<{
        total_orders: string;
        active_orders: string;
        served_orders: string;
        revenue_fils: string;
        avg_order_fils: string;
      }>(`
        SELECT
          COUNT(*) as total_orders,
          COUNT(*) FILTER (WHERE status IN ('new', 'accepted', 'preparing', 'ready')) as active_orders,
          COUNT(*) FILTER (WHERE status = 'served') as served_orders,
          COALESCE(SUM(total_fils) FILTER (WHERE status NOT IN ('cancelled', 'voided')), 0) as revenue_fils,
          COALESCE(ROUND(AVG(total_fils) FILTER (WHERE status NOT IN ('cancelled', 'voided'))), 0) as avg_order_fils
        FROM orders
      `),
      query<{ total: string; verified: string; unverified: string }>(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE allergen_verification_status = 'verified') as verified,
          COUNT(*) FILTER (WHERE allergen_verification_status != 'verified') as unverified
        FROM menu_items
      `),
      query<{ total: string; low_stock: string }>(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE stock_qty <= reorder_level) as low_stock
        FROM inventory_items
      `),
      query<{ open_count: string; high_priority: string }>(`
        SELECT
          COUNT(*) FILTER (WHERE status != 'resolved') as open_count,
          COUNT(*) FILTER (WHERE status != 'resolved' AND priority = 'high') as high_priority
        FROM escalations
      `),
      query<{ pending: string; approved: string; rejected: string }>(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending') as pending,
          COUNT(*) FILTER (WHERE status = 'approved') as approved,
          COUNT(*) FILTER (WHERE status = 'rejected') as rejected
        FROM manager_approvals
      `),
      query<{ total: string; delivered: string; dead_letter: string }>(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
          COUNT(*) FILTER (WHERE status = 'dead_letter') as dead_letter
        FROM pos_outbox
      `),
      verifyAuditChain(),
    ]);

  const r = resStats.rows[0];
  const o = orderStats.rows[0];
  const covers = Number(r.total_covers);
  const allocSeats = Number(r.total_allocated_seats);

  return {
    reservations: {
      total: Number(r.total_reservations),
      confirmed: Number(r.confirmed_count),
      pendingApproval: Number(r.pending_approval_count),
      cancelled: Number(r.cancelled_count),
      activeCovers: covers,
      allocatedSeats: allocSeats,
      tablePackingEfficiencyPct: allocSeats > 0 ? Number(((covers / allocSeats) * 100).toFixed(1)) : 0,
    },
    orders: {
      total: Number(o.total_orders),
      activeInKitchen: Number(o.active_orders),
      served: Number(o.served_orders),
      revenueFils: Number(o.revenue_fils),
      avgOrderFils: Number(o.avg_order_fils),
    },
    menu: {
      totalItems: Number(menuStats.rows[0].total),
      allergenVerified: Number(menuStats.rows[0].verified),
      allergenUnverified: Number(menuStats.rows[0].unverified),
    },
    inventory: {
      totalIngredients: Number(invStats.rows[0].total),
      lowStockCount: Number(invStats.rows[0].low_stock),
    },
    escalations: {
      open: Number(escStats.rows[0].open_count),
      highPriorityOpen: Number(escStats.rows[0].high_priority),
    },
    approvals: {
      pending: Number(appStats.rows[0].pending),
      approved: Number(appStats.rows[0].approved),
      rejected: Number(appStats.rows[0].rejected),
    },
    pos: {
      totalEvents: Number(posStats.rows[0].total),
      delivered: Number(posStats.rows[0].delivered),
      deadLetter: Number(posStats.rows[0].dead_letter),
    },
    auditChain,
  };
}
