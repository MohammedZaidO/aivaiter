import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.AIVAITER_DB_PATH || path.join(process.cwd(), 'data', 'aivaiter-demo.db');
const dbDir = path.dirname(dbPath);

// Ensure data directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new Database(dbPath);

// Enable WAL mode for better concurrency
db.pragma('journal_mode = WAL');

// Initialize database schema
export function initDb() {
  // Bookings table
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      guests INTEGER NOT NULL,
      special_request TEXT,
      status TEXT DEFAULT 'pending',
      idempotency_key TEXT UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe migration for pre-existing local SQLite databases
  const bookingCols = db.prepare(`PRAGMA table_info(bookings)`).all() as { name: string }[];
  if (!bookingCols.some((c) => c.name === 'slot_iso')) {
    db.exec(`ALTER TABLE bookings ADD COLUMN slot_iso TEXT`);
  }
  if (!bookingCols.some((c) => c.name === 'idempotency_key')) {
    db.exec(`ALTER TABLE bookings ADD COLUMN idempotency_key TEXT`);
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_idempotency_key ON bookings(idempotency_key) WHERE idempotency_key IS NOT NULL`);
  }

  // Orders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT UNIQUE NOT NULL,
      table_id TEXT,
      items TEXT NOT NULL,
      total REAL NOT NULL,
      status TEXT DEFAULT 'new',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Order status history
  db.exec(`
    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    )
  `);

  // Handoff tasks table
  db.exec(`
    CREATE TABLE IF NOT EXISTS handoff_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id TEXT,
      reason TEXT NOT NULL,
      context TEXT,
      assigned_to TEXT,
      status TEXT DEFAULT 'pending',
      resolution TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      resolved_at TEXT
    )
  `);

  // Events table for analytics
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      event_data TEXT,
      session_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Menu edits table
  db.exec(`
    
    CREATE TABLE IF NOT EXISTS escalations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT UNIQUE NOT NULL,
      booking_reference TEXT,
      guest_name TEXT NOT NULL,
      contact TEXT,
      reason TEXT NOT NULL,
      status TEXT DEFAULT 'queued_local_demo',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS menu_edits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id TEXT NOT NULL,
      field TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

// Seed data functions
export function seedBookings() {
  const count = db.prepare('SELECT COUNT(*) as count FROM bookings').get() as { count: number };
  
  if (count.count === 0) {
    const insert = db.prepare(`
      INSERT INTO bookings (reference, name, phone, email, date, time, guests, special_request, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedData = [
      { ref: 'BK001', name: 'Ahmed Al-Fayed', phone: '+971 50 123 4567', email: 'ahmed@email.com', date: '2024-11-26', time: '20:00', guests: 4, special: 'Anniversary dinner', status: 'confirmed' },
      { ref: 'BK002', name: 'Sarah Johnson', phone: '+971 55 987 6543', email: 'sarah@email.com', date: '2024-11-26', time: '19:30', guests: 2, special: 'Window seat', status: 'pending' },
      { ref: 'BK003', name: 'Rajesh Kumar', phone: '+971 56 456 7890', email: 'rajesh@email.com', date: '2024-11-26', time: '21:00', guests: 6, special: 'Vegetarian options', status: 'confirmed' },
      { ref: 'BK004', name: 'Fatima Hassan', phone: '+971 50 321 0987', email: 'fatima@email.com', date: '2024-11-26', time: '20:30', guests: 3, special: '', status: 'cancelled' },
      { ref: 'BK005', name: 'Michael Chen', phone: '+971 55 654 3210', email: 'michael@email.com', date: '2024-11-27', time: '19:00', guests: 2, special: 'Business dinner', status: 'confirmed' },
    ];

    const insertMany = db.transaction((bookings) => {
      for (const booking of bookings) {
        insert.run(booking.ref, booking.name, booking.phone, booking.email, booking.date, booking.time, booking.guests, booking.special, booking.status);
      }
    });

    insertMany(seedData);
    console.log('Seeded demo bookings');
  }
}

export function seedEvents() {
  const count = db.prepare('SELECT COUNT(*) as count FROM events').get() as { count: number };
  
  if (count.count === 0) {
    const insert = db.prepare(`
      INSERT INTO events (event_type, event_data, session_id)
      VALUES (?, ?, ?)
    `);

    const seedData = [
      { type: 'menu_question', data: JSON.stringify({ question: 'What are your vegetarian options?', answered: true }), session: 'demo-1' },
      { type: 'menu_question', data: JSON.stringify({ question: 'Do you have gluten-free options?', answered: false }), session: 'demo-2' },
      { type: 'unavailable_item', data: JSON.stringify({ item: 'Truffle Pasta', requested: true }), session: 'demo-3' },
      { type: 'dietary_request', data: JSON.stringify({ request: 'nut allergy', needs_staff: true }), session: 'demo-4' },
      { type: 'booking_started', data: JSON.stringify({ guests: 4, date: '2024-11-26' }), session: 'demo-5' },
      { type: 'handoff_requested', data: JSON.stringify({ reason: 'complex dietary requirements' }), session: 'demo-6' },
    ];

    const insertMany = db.transaction((events) => {
      for (const event of events) {
        insert.run(event.type, event.data, event.session);
      }
    });

    insertMany(seedData);
    console.log('Seeded demo events');
  }
}

export function resetDemo() {
  // Clear all tables
  db.exec('DELETE FROM bookings');
  db.exec('DELETE FROM orders');
  db.exec('DELETE FROM order_status_history');
  db.exec('DELETE FROM handoff_tasks');
  db.exec('DELETE FROM events');
  db.exec('DELETE FROM menu_edits');

  // Reseed
  seedBookings();
  seedEvents();

  console.log('Demo data reset to seed state');
}

// Initialize on import
initDb();
seedBookings();
seedEvents();
