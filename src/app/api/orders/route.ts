import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET all orders
export async function GET() {
  try {
    const orders = db.prepare(`
      SELECT o.*, 
             GROUP_CONCAT(
               json_object(
                 'id', osh.id,
                 'status', osh.status,
                 'notes', osh.notes,
                 'created_at', osh.created_at
               ), '|||'
             ) as status_history
      FROM orders o
      LEFT JOIN order_status_history osh ON o.id = osh.order_id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `).all();

    // Parse status history
    const parsedOrders = orders.map((order: any) => ({
      ...order,
      items: JSON.parse(order.items),
      status_history: order.status_history 
        ? order.status_history.split('|||').map((h: string) => JSON.parse(h))
        : []
    }));

    return NextResponse.json({ orders: parsedOrders });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

// POST create new order
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tableId, items, total } = body;

    // Validate required fields
    if (!items || !total) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Generate reference number
    const reference = `ORD${String(Date.now()).slice(-6)}`;

    const result = db.prepare(`
      INSERT INTO orders (reference, table_id, items, total, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(reference, tableId || null, JSON.stringify(items), total, 'new');

    // Add initial status history
    db.prepare(`
      INSERT INTO order_status_history (order_id, status, notes)
      VALUES (?, ?, ?)
    `).run(result.lastInsertRowid, 'new', 'Order created');

    return NextResponse.json({ 
      success: true, 
      reference,
      orderId: result.lastInsertRowid 
    });
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
  }
}

// PATCH update order status
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, status, notes } = body;

    if (!id || !status) {
      return NextResponse.json({ error: 'Missing id or status' }, { status: 400 });
    }

    // Update order status
    db.prepare(`
      UPDATE orders 
      SET status = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(status, id);

    // Add status history entry
    db.prepare(`
      INSERT INTO order_status_history (order_id, status, notes)
      VALUES (?, ?, ?)
    `).run(id, status, notes || null);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating order:', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}
