import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET all events (for analytics)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const eventType = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') || '100');

    let query = 'SELECT * FROM events';
    const params: any[] = [];

    if (eventType) {
      query += ' WHERE event_type = ?';
      params.push(eventType);
    }

    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    const events = db.prepare(query).all(...params);

    // Parse event data
    const parsedEvents = events.map((event: any) => ({
      ...event,
      event_data: JSON.parse(event.event_data)
    }));

    return NextResponse.json({ events: parsedEvents });
  } catch (error) {
    console.error('Error fetching events:', error);
    return NextResponse.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}

// POST record new event
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { eventType, eventData, sessionId } = body;

    if (!eventType) {
      return NextResponse.json({ error: 'Missing event_type' }, { status: 400 });
    }

    const result = db.prepare(`
      INSERT INTO events (event_type, event_data, session_id)
      VALUES (?, ?, ?)
    `).run(eventType, JSON.stringify(eventData || {}), sessionId || null);

    return NextResponse.json({ 
      success: true, 
      eventId: result.lastInsertRowid 
    });
  } catch (error) {
    console.error('Error recording event:', error);
    return NextResponse.json({ error: 'Failed to record event' }, { status: 500 });
  }
}
