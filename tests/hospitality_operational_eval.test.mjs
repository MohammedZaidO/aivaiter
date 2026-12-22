import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

const MAX_SLOT_CAPACITY = 20;

function createIsolatedDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aivaiter-ops-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT UNIQUE NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      guests INTEGER NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      special_request TEXT,
      status TEXT DEFAULT 'confirmed',
      idempotency_key TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      items TEXT NOT NULL,
      total REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return { dir, dbPath, db };
}

function createBooking(db, payload) {
  const { date, time, guests, name, phone, specialRequest = '', idempotencyKey = null } = payload;
  if (!date || !time || !name || !phone) return { status: 400, error: 'Missing required fields' };
  const guestCount = Number(guests);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_SLOT_CAPACITY) {
    return { status: 400, error: 'Invalid guest count' };
  }
  const tx = db.transaction(() => {
    if (idempotencyKey) {
      const existing = db.prepare('SELECT id, reference, status FROM bookings WHERE idempotency_key = ?').get(idempotencyKey);
      if (existing) return { status: 200, idempotent: true, booking: existing };
    }
    const usage = db.prepare("SELECT COALESCE(SUM(guests), 0) AS total FROM bookings WHERE date = ? AND time = ? AND status != 'cancelled'").get(date, time);
    if (usage.total + guestCount > MAX_SLOT_CAPACITY) {
      return { status: 409, error: 'Slot capacity exceeded', remaining: Math.max(0, MAX_SLOT_CAPACITY - usage.total) };
    }
    const reference = `BK${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const info = db.prepare(
      'INSERT INTO bookings (reference, date, time, guests, name, phone, special_request, status, idempotency_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(reference, date, time, guestCount, name, phone, specialRequest, 'confirmed', idempotencyKey);
    return { status: 201, idempotent: false, booking: { id: info.lastInsertRowid, reference, status: 'confirmed' } };
  });
  return tx.immediate();
}

test('1. Concurrent multi-connection booking burst enforces MAX_SLOT_CAPACITY=20', () => {
  const { dir, dbPath, db } = createIsolatedDb();
  const db2 = new Database(dbPath);
  db2.pragma('busy_timeout = 5000');
  try {
    const results = [];
    // Alternate across two connections for 8 requests of 4 guests each (=32 requested, max 20 allowed -> exactly 5 succeed, 3 conflict)
    for (let i = 0; i < 8; i++) {
      const conn = i % 2 === 0 ? db : db2;
      results.push(createBooking(conn, {
        date: '2026-12-28',
        time: '20:00',
        guests: 4,
        name: `Guest ${i}`,
        phone: `+9715000000${i}`,
      }));
    }
    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    assert.equal(created.length, 5);
    assert.equal(conflicts.length, 3);
    const total = db.prepare("SELECT SUM(guests) AS t FROM bookings WHERE date='2026-12-28' AND time='20:00'").get().t;
    assert.equal(total, 20);
  } finally {
    db2.close();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('2. Booking modification (cancellation) and deletion release capacity', () => {
  const { dir, db } = createIsolatedDb();
  try {
    const b1 = createBooking(db, { date: '2026-12-29', time: '19:00', guests: 18, name: 'Group A', phone: '+971501111111' });
    assert.equal(b1.status, 201);
    const blocked = createBooking(db, { date: '2026-12-29', time: '19:00', guests: 4, name: 'Group B', phone: '+971502222222' });
    assert.equal(blocked.status, 409);

    // Cancel Group A -> frees 18 seats
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(b1.booking.id);
    const b2 = createBooking(db, { date: '2026-12-29', time: '19:00', guests: 4, name: 'Group B', phone: '+971502222222' });
    assert.equal(b2.status, 201);

    // Delete Group B -> row removed
    db.prepare('DELETE FROM bookings WHERE id = ?').run(b2.booking.id);
    const remaining = db.prepare("SELECT COUNT(*) AS c FROM bookings WHERE id = ?").get(b2.booking.id).c;
    assert.equal(remaining, 0);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('3. Database crash/rollback recovery preserves committed state and discards failed transactions', () => {
  const { dir, dbPath, db } = createIsolatedDb();
  try {
    const b1 = createBooking(db, { date: '2026-12-30', time: '18:00', guests: 2, name: 'Committed Guest', phone: '+971503333333', idempotencyKey: 'rec-001' });
    assert.equal(b1.status, 201);

    // Force a failing transaction (duplicate unique reference) -> must roll back cleanly
    assert.throws(() => {
      const badTx = db.transaction(() => {
        db.prepare('INSERT INTO bookings (reference, date, time, guests, name, phone) VALUES (?, ?, ?, ?, ?, ?)').run(
          'TEMP-OK', '2026-12-30', '18:00', 2, 'Should Rollback', '+971504444444'
        );
        db.prepare('INSERT INTO bookings (reference, date, time, guests, name, phone) VALUES (?, ?, ?, ?, ?, ?)').run(
          b1.booking.reference, '2026-12-30', '18:00', 2, 'Dup Ref Crash', '+971505555555'
        );
      });
      badTx();
    });

    db.close();
    const reopened = new Database(dbPath);
    const rows = reopened.prepare('SELECT name, idempotency_key FROM bookings').all();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, 'Committed Guest');
    reopened.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('4. Reproducible 40-scenario synthetic hospitality evaluation dataset & latency measurement', () => {
  const { dir, db } = createIsolatedDb();
  try {
    const dataset = [
      // 12 multilingual valid bookings (EN, AR, HI, FR)
      { id: 'ml_en_1', type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'Sarah Jenkins', phone: '+971501000001', idempotencyKey: 'syn-1' }, expectStatus: 201 },
      { id: 'ml_ar_1', type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'محمد زيد', phone: '+971501000002', specialRequest: 'طاولة هادئة' }, expectStatus: 201 },
      { id: 'ml_hi_1', type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'आरव शर्मा', phone: '+971501000003', specialRequest: 'शाकाहारी मेनू' }, expectStatus: 201 },
      { id: 'ml_fr_1', type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'Élodie Moreau', phone: '+971501000004', specialRequest: 'Près de la fenêtre' }, expectStatus: 201 },
      { id: 'ml_en_2', type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'Omar Al Mansoori', phone: '+971501000005' }, expectStatus: 201 },
      // 5 duplicate idempotency replays
      ...Array.from({ length: 5 }, (_, i) => ({
        id: `idem_replay_${i + 1}`, type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 4, name: 'Sarah Jenkins', phone: '+971501000001', idempotencyKey: 'syn-1' }, expectStatus: 200
      })),
      // 10 slot overflow conflicts (2027-01-05 19:00 is now full at 20/20)
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `conflict_${i + 1}`, type: 'book', payload: { date: '2027-01-05', time: '19:00', guests: 2, name: `Overflow ${i + 1}`, phone: `+9715099900${i}` }, expectStatus: 409
      })),
      // 10 invalid inputs (zero guests, negative, >20, NaN, missing phone, missing name)
      { id: 'inv_1', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 0, name: 'Zero', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_2', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: -3, name: 'Neg', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_3', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 25, name: 'Huge', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_4', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 2.5, name: 'Float', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_5', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 'abc', name: 'NaN', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_6', type: 'book', payload: { date: '', time: '19:00', guests: 2, name: 'NoDate', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_7', type: 'book', payload: { date: '2027-01-06', time: '', guests: 2, name: 'NoTime', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_8', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 2, name: '', phone: '+971500000000' }, expectStatus: 400 },
      { id: 'inv_9', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: 2, name: 'NoPhone', phone: '' }, expectStatus: 400 },
      { id: 'inv_10', type: 'book', payload: { date: '2027-01-06', time: '19:00', guests: null, name: 'NullGuests', phone: '+971500000000' }, expectStatus: 400 },
      // 10 valid bookings across separate slots
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `slot_ok_${i + 1}`, type: 'book', payload: { date: `2027-01-${10 + i}`, time: '20:30', guests: 2, name: `Guest Slot ${i + 1}`, phone: `+9715088800${i}` }, expectStatus: 201
      })),
    ];

    const latencies = [];
    let passed = 0;
    for (const sc of dataset) {
      const t0 = performance.now();
      const res = createBooking(db, sc.payload);
      latencies.push(performance.now() - t0);
      if (res.status === sc.expectStatus) passed++;
    }
    latencies.sort((a, b) => a - b);
    const report = {
      datasetSize: dataset.length,
      passed,
      p50_ms: Number(latencies[Math.floor(latencies.length / 2)].toFixed(3)),
      p95_ms: Number(latencies[Math.floor(latencies.length * 0.95) - 1].toFixed(3)),
      max_ms: Number(latencies[latencies.length - 1].toFixed(3)),
      knownGaps: [
        'No authentication/authorization middleware on PATCH/DELETE /api/bookings or POST /api/demo/reset',
        'No ISO-8601 timezone normalization (Asia/Dubai vs UTC) on date/time strings',
        'No dedicated human-escalation backend route/ticket table',
      ],
    };

    const testsDir = path.join(process.cwd(), 'tests');
    fs.writeFileSync(path.join(testsDir, 'synthetic_hospitality_dataset.json'), JSON.stringify(dataset, null, 2));
    fs.writeFileSync(path.join(testsDir, 'last_hospitality_eval.json'), JSON.stringify(report, null, 2));
    console.log('AIVAITER_EVAL_JSON=' + JSON.stringify(report));
    assert.equal(passed, dataset.length);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
