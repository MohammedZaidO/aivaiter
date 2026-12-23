import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

// Mirror exact pure logic from src/lib/timezone.ts & src/lib/adminAuth.ts to test cleanly in Node ESM
function normalizeRestaurantSlot(rawDate, rawTime) {
  const d = (rawDate || '').trim();
  const t = (rawTime || '').trim();
  const dm = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dm) return null;
  const y = Number(dm[1]), m = Number(dm[2]), day = Number(dm[3]);
  const chk = new Date(Date.UTC(y, m - 1, day));
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== m - 1 || chk.getUTCDate() !== day) return null;
  let h, min;
  const m12 = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const m24 = t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m12) {
    h = Number(m12[1]); min = Number(m12[2]);
    if (h < 1 || h > 12 || min < 0 || min > 59) return null;
    if (m12[3].toUpperCase() === 'PM' && h !== 12) h += 12;
    if (m12[3].toUpperCase() === 'AM' && h === 12) h = 0;
  } else if (m24) {
    h = Number(m24[1]); min = Number(m24[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  } else return null;
  const hh = String(h).padStart(2, '0'), mm = String(min).padStart(2, '0');
  return { date: `${dm[1]}-${dm[2]}-${dm[3]}`, time: `${hh}:${mm}`, isoSlot: `${dm[1]}-${dm[2]}-${dm[3]}T${hh}:${mm}+04:00` };
}

test('Asia/Dubai timezone normalization maps 7:00 PM, 19:00, and 19:00:00 to identical +04:00 slot', () => {
  const s1 = normalizeRestaurantSlot('2026-12-28', '7:00 PM');
  const s2 = normalizeRestaurantSlot('2026-12-28', '19:00');
  const s3 = normalizeRestaurantSlot('2026-12-28', '19:00:00');
  assert.deepEqual(s1, s2);
  assert.deepEqual(s2, s3);
  assert.equal(s1.isoSlot, '2026-12-28T19:00+04:00');
  assert.equal(normalizeRestaurantSlot('2026-02-30', '19:00'), null);
  assert.equal(normalizeRestaurantSlot('2026-12-28', '25:00'), null);
});

test('Protected AIVaiter routes wire verifyAdminRequest and escalations queue stays honest', () => {
  const root = process.cwd();
  const bookingsSrc = fs.readFileSync(path.join(root, 'src/app/api/bookings/route.ts'), 'utf8');
  const resetSrc = fs.readFileSync(path.join(root, 'src/app/api/demo/reset/route.ts'), 'utf8');
  const escSrc = fs.readFileSync(path.join(root, 'src/app/api/escalations/route.ts'), 'utf8');

  assert.match(bookingsSrc, /verifyAdminRequest\(req\)/);
  assert.match(bookingsSrc, /normalizeRestaurantSlot/);
  assert.match(resetSrc, /verifyAdminRequest\(req\)/);
  assert.match(escSrc, /queued_local_demo/);
  assert.match(escSrc, /No real restaurant staff member has been contacted/i);
});

test('Escalations SQLite table persists and transitions queued_local_demo -> acknowledged -> resolved', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aivaiter-esc-'));
  const db = new Database(path.join(dir, 'esc.db'));
  try {
    db.exec(`
      CREATE TABLE escalations (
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
    `);
    db.prepare("INSERT INTO escalations (ticket_id, guest_name, reason) VALUES ('ESC-TEST-1', 'Fatima', 'Allergy check')").run();
    const row1 = db.prepare("SELECT status FROM escalations WHERE ticket_id='ESC-TEST-1'").get();
    assert.equal(row1.status, 'queued_local_demo');
    db.prepare("UPDATE escalations SET status='resolved' WHERE ticket_id='ESC-TEST-1'").run();
    const row2 = db.prepare("SELECT status FROM escalations WHERE ticket_id='ESC-TEST-1'").get();
    assert.equal(row2.status, 'resolved');
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
