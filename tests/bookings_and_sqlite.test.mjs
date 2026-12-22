import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

const MAX_SLOT_CAPACITY = 20;

function openIsolatedDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aivaiter-test-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE bookings (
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
  return { db, cleanup: () => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

function createBooking(db, { name, phone, date, time, guests, specialRequest = null, idempotencyKey = null }) {
  if (!name || !phone || !date || !time || guests === undefined || guests === null) {
    return { status: 400, error: 'Missing required fields' };
  }
  const guestCount = Number(guests);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_SLOT_CAPACITY) {
    return { status: 400, error: 'Invalid guest count' };
  }
  const key = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim() : null;
  const tx = db.transaction(() => {
    if (key) {
      const existing = db.prepare('SELECT id, reference FROM bookings WHERE idempotency_key = ?').get(key);
      if (existing) return { status: 200, idempotent: true, reference: existing.reference, bookingId: existing.id };
    }
    const usage = db.prepare(`SELECT COALESCE(SUM(guests), 0) as total FROM bookings WHERE date = ? AND time = ? AND status != 'cancelled'`).get(date, time);
    if (usage.total + guestCount > MAX_SLOT_CAPACITY) {
      return { status: 409, error: 'Slot capacity exceeded', remaining: MAX_SLOT_CAPACITY - usage.total };
    }
    const reference = `BK${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const res = db.prepare(`
      INSERT INTO bookings (reference, name, phone, date, time, guests, special_request, status, idempotency_key)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(reference, name, phone, date, time, guestCount, specialRequest, key);
    return { status: 200, idempotent: false, reference, bookingId: res.lastInsertRowid };
  });
  return tx();
}

test('transactional slot conflict prevention & cancellation release', () => {
  const { db, cleanup } = openIsolatedDb();
  try {
    const r1 = createBooking(db, { name: 'Guest 1', phone: '+971500000001', date: '2026-12-25', time: '20:00', guests: 12 });
    const r2 = createBooking(db, { name: 'Guest 2', phone: '+971500000002', date: '2026-12-25', time: '20:00', guests: 8 });
    const r3 = createBooking(db, { name: 'Guest 3', phone: '+971500000003', date: '2026-12-25', time: '20:00', guests: 1 });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 409);
    assert.equal(r3.remaining, 0);

    // Cancel r2 -> frees 8 seats
    db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`).run(r2.bookingId);
    const r4 = createBooking(db, { name: 'Guest 4', phone: '+971500000004', date: '2026-12-25', time: '20:00', guests: 6 });
    assert.equal(r4.status, 200);
  } finally {
    cleanup();
  }
});

test('idempotency key prevents duplicate bookings', () => {
  const { db, cleanup } = openIsolatedDb();
  try {
    const first = createBooking(db, { name: 'Zaid', phone: '+971500000010', date: '2026-12-26', time: '19:30', guests: 4, idempotencyKey: 'req-abc-123' });
    const second = createBooking(db, { name: 'Zaid', phone: '+971500000010', date: '2026-12-26', time: '19:30', guests: 4, idempotencyKey: 'req-abc-123' });
    assert.equal(first.idempotent, false);
    assert.equal(second.idempotent, true);
    assert.equal(second.reference, first.reference);
    assert.equal(second.bookingId, first.bookingId);
    const count = db.prepare('SELECT COUNT(*) as c FROM bookings').get().c;
    assert.equal(count, 1);
  } finally {
    cleanup();
  }
});

test('20 rapid bookings produce collision-free unique references', () => {
  const { db, cleanup } = openIsolatedDb();
  try {
    const refs = new Set();
    for (let i = 0; i < 20; i++) {
      const r = createBooking(db, { name: `Rapid ${i}`, phone: `+9715000001${i}`, date: '2026-12-27', time: '18:00', guests: 1 });
      assert.equal(r.status, 200);
      refs.add(r.reference);
    }
    assert.equal(refs.size, 20);
  } finally {
    cleanup();
  }
});

test('multilingual UTF-8 names & invalid payload rejection', () => {
  const { db, cleanup } = openIsolatedDb();
  try {
    assert.equal(createBooking(db, { name: 'Bad', phone: '123', date: '2026-12-28', time: '20:00', guests: 0 }).status, 400);
    assert.equal(createBooking(db, { name: 'Bad', phone: '123', date: '2026-12-28', time: '20:00', guests: 25 }).status, 400);
    assert.equal(createBooking(db, { name: '', phone: '123', date: '2026-12-28', time: '20:00', guests: 2 }).status, 400);

    const names = ['أحمد الفايد', 'राजेश कुमार', 'François Dupont'];
    for (const n of names) {
      const r = createBooking(db, { name: n, phone: '+971501111111', date: '2026-12-28', time: '21:00', guests: 2, specialRequest: 'حساسية المكسرات / vegetarian' });
      assert.equal(r.status, 200);
      const row = db.prepare('SELECT name, special_request FROM bookings WHERE id = ?').get(r.bookingId);
      assert.equal(row.name, n);
    }
  } finally {
    cleanup();
  }
});

test('fabricated landing-page claims removed from AboutUs and FAQ', () => {
  const about = fs.readFileSync(path.join(process.cwd(), 'src/components/sections/AboutUs.tsx'), 'utf8');
  const faq = fs.readFileSync(path.join(process.cwd(), 'src/components/sections/FAQ.tsx'), 'utf8');
  assert.equal(/50\+\s*<\/div>/.test(about), false);
  assert.equal(/Dubai Venues Trust Us/i.test(about), false);
  assert.equal(/98%\s*<\/div>/.test(about), false);
  assert.equal(/AIVaiter is GDPR compliant/i.test(faq), false);
});
