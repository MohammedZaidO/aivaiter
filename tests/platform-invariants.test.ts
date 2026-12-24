import { performance } from 'node:perf_hooks';
import { initSchemaAndSeed } from '../src/lib/seed';
import { query, closePool } from '../src/lib/pg';
import { createReservation, getFloorAvailability } from '../src/lib/services/reservations';
import { createValidatedOrder, transitionOrderStatus } from '../src/lib/services/orders';
import { recommendVerifiedAllergenSafeMenu } from '../src/lib/services/allergens';
import { decideManagerApproval } from '../src/lib/services/approvals';
import { processPosOutbox, replayPosDeadLetter } from '../src/lib/services/pos';
import { computeDemandForecast } from '../src/lib/services/forecasting';
import { handleConciergeMessage } from '../src/lib/services/concierge';
import { verifyAuditChain } from '../src/lib/audit';

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  durationMs: number;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => Promise<string>) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    results.push({ name, passed: true, detail, durationMs: Number((performance.now() - t0).toFixed(2)) });
  } catch (err) {
    results.push({
      name,
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
      durationMs: Number((performance.now() - t0).toFixed(2)),
    });
  }
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  await initSchemaAndSeed(true);

  // 1. Concurrent Reservation Allocation & Anti-Overbooking (15 parallel 4-top requests for 2026-12-26 19:00)
  await runTest('1. Concurrent reservation allocation prevents overbooking (15 parallel 4-top requests)', async () => {
    const reqs = Array.from({ length: 15 }, (_, i) =>
      createReservation({
        guestName: `Concurrent Guest ${i + 1}`,
        guestPhone: `+971 50 700 00${String(i).padStart(2, '0')}`,
        date: '2026-12-26',
        time: '19:00',
        partySize: 4,
        durationMinutes: 90,
      }),
    );
    const outcomes = await Promise.all(reqs);
    const created = outcomes.filter((o) => o.kind === 'created');
    const conflicts = outcomes.filter((o) => o.kind === 'conflict');

    const assignedTables: string[] = [];
    for (const s of created) {
      if (s.kind === 'created') assignedTables.push(...s.reservation.table_codes);
    }
    const uniqueTables = new Set(assignedTables);
    assert(assignedTables.length === uniqueTables.size, 'Overlapping table assignment detected!');
    assert(created.length >= 6 && conflicts.length >= 1, `Expected partial fill + rejections, got ${created.length} created / ${conflicts.length} conflicts`);

    const floor = await getFloorAvailability('2026-12-26', '19:00');
    assert(floor.occupiedSeats <= floor.totalSeats, 'Occupied seats exceeded total floor capacity!');
    return `${created.length} allocated, ${conflicts.length} safely rejected, 0 table overlaps, ${floor.seatUtilizationPct}% seat utilization`;
  });

  // 2. Reservation Idempotency Replay
  await runTest('2. Reservation idempotency key prevents duplicate bookings', async () => {
    const key = 'idem-res-test-001';
    const first = await createReservation({
      guestName: 'Idempotent Diner',
      guestPhone: '+971 55 111 2222',
      date: '2026-12-27',
      time: '18:30',
      partySize: 2,
      durationMinutes: 90,
      idempotencyKey: key,
    });
    const second = await createReservation({
      guestName: 'Idempotent Diner',
      guestPhone: '+971 55 111 2222',
      date: '2026-12-27',
      time: '18:30',
      partySize: 2,
      durationMinutes: 90,
      idempotencyKey: key,
    });
    assert(first.kind === 'created' && second.kind === 'idempotent', `Expected created then idempotent, got ${first.kind} / ${second.kind}`);
    assert(first.reservation.reference === second.reservation.reference, 'References must match exactly');
    return `Replayed ${first.reservation.reference} without duplicate row`;
  });

  // 3. Large-Party Combinable Tables + Manager Approval + Self-Approval Prevention
  await runTest('3. Large-party combinable tables + manager approval + self-approval refusal', async () => {
    const res = await createReservation(
      {
        guestName: 'Executive Delegation',
        guestPhone: '+971 50 999 8888',
        date: '2026-12-28',
        time: '20:00',
        partySize: 10,
        durationMinutes: 90,
      },
      { id: 'mgr-1', role: 'manager' },
    );
    assert(res.kind === 'created' && res.requiresManagerApproval && res.approvalCode, '10-top must require manager approval');
    assert(res.reservation.allocated_seats >= 10, 'Combined tables must hold >= 10 seats');

    // Attempt self-approval by mgr-1 -> MUST FAIL (403)
    const selfAttempt = await decideManagerApproval({
      approvalCode: res.approvalCode,
      decision: 'approved',
      actor: { id: 'mgr-1', email: 'manager@aivaiter.demo', name: 'Amina', role: 'manager' },
    });
    assert(!selfAttempt.ok && selfAttempt.status === 403, `Self-approval must be blocked with 403, got ${JSON.stringify(selfAttempt)}`);

    // Approve by another manager -> MUST SUCCEED
    const validApproval = await decideManagerApproval({
      approvalCode: res.approvalCode,
      decision: 'approved',
      actor: { id: 'mgr-2', email: 'director@aivaiter.demo', name: 'Director', role: 'manager' },
    });
    assert(validApproval.ok, 'Different manager approval must succeed');
    return `Allocated ${res.reservation.table_codes.join('+')} (${res.reservation.allocated_seats} seats); self-approval blocked (403); peer approval succeeded`;
  });

  // 4. Validated Order: Integer Fils Calculation, Invalid SKU Rejection, Atomic Inventory Decrement & Rollback
  await runTest('4. Integer-fils order validation, invalid SKU rejection & atomic inventory decrement/restock', async () => {
    const badSku = await createValidatedOrder({
      tableCode: 'T4',
      discountFils: 0,
      items: [{ sku: 'FAKE-SKU-999', quantity: 1 }],
    });
    assert(badSku.kind === 'invalid_items', `Invalid SKU must return invalid_items, got ${badSku.kind}`);

    const beforeStock = await query<{ stock_qty: string }>(
      `SELECT stock_qty FROM inventory_items WHERE sku = 'ING-LAMB'`,
    );
    const qtyBefore = Number(beforeStock.rows[0].stock_qty);

    // 2x SIG-BIRYANI (8500 fils each = 17000 fils subtotal; 5% VAT = 850 fils; total = 17850 fils)
    const ord = await createValidatedOrder({
      tableCode: 'T4',
      guestName: 'Fils Verification Guest',
      discountFils: 0,
      idempotencyKey: 'idem-ord-test-001',
      items: [{ sku: 'SIG-BIRYANI', quantity: 2 }],
    });
    assert(ord.kind === 'created', `Valid order failed: ${JSON.stringify(ord)}`);
    assert(ord.order.subtotal_fils === 17000, `Expected 17000 fils subtotal, got ${ord.order.subtotal_fils}`);
    assert(ord.order.tax_fils === 850, `Expected 850 fils VAT, got ${ord.order.tax_fils}`);
    assert(ord.order.total_fils === 17850, `Expected 17850 fils total, got ${ord.order.total_fils}`);

    const afterStock = await query<{ stock_qty: string }>(
      `SELECT stock_qty FROM inventory_items WHERE sku = 'ING-LAMB'`,
    );
    const qtyAfter = Number(afterStock.rows[0].stock_qty);
    assert(qtyAfter < qtyBefore, `Expected ING-LAMB stock decrement, got ${qtyBefore} -> ${qtyAfter}`);

    const replay = await createValidatedOrder({
      tableCode: 'T4',
      guestName: 'Fils Verification Guest',
      discountFils: 0,
      idempotencyKey: 'idem-ord-test-001',
      items: [{ sku: 'SIG-BIRYANI', quantity: 2 }],
    });
    assert(replay.kind === 'idempotent', 'Order replay must be idempotent');

    const huge = await createValidatedOrder({
      tableCode: 'T4',
      discountFils: 0,
      items: [{ sku: 'SIG-BIRYANI', quantity: 200 }],
    });
    assert(huge.kind === 'insufficient_inventory', `Order exceeding stock must return insufficient_inventory, got ${huge.kind}`);

    const cancelled = await transitionOrderStatus(ord.order.id, 'cancelled', { id: 'mgr-1', role: 'manager' });
    assert(cancelled.ok && cancelled.restocked, 'Cancelling new order must restock inventory');
    const finalStock = await query<{ stock_qty: string }>(
      `SELECT stock_qty FROM inventory_items WHERE sku = 'ING-LAMB'`,
    );
    assert(Math.abs(Number(finalStock.rows[0].stock_qty) - qtyBefore) < 0.001, 'Restock did not restore exact stock');

    return `17850 fils exact (incl. 850 VAT), invalid SKU rejected, oversell blocked, stock ${qtyBefore}->${qtyAfter}->${qtyBefore} kg atomic`;
  });

  // 5. Verified Allergen Safety Gate
  await runTest('5. Allergen safety refuses unverified dishes & auto-escalates', async () => {
    const check = await recommendVerifiedAllergenSafeMenu({
      allergens: ['nuts'],
      specificDishQuery: 'Liwa Khalas Date Tart',
      guestName: 'Allergy Test Guest',
      createEscalationOnUnverified: true,
    });
    assert(check.requiresStaffVerification, 'Unverified dish must require staff verification');
    assert(check.unverifiedRefused.some((u) => u.name.includes('Liwa Khalas Date Tart')), 'Liwa Khalas Date Tart must be in unverifiedRefused');
    assert(check.escalationTicketId !== null, 'Unverified dish inquiry must create escalation ticket');
    assert(
      check.safeVerifiedItems.every((i) => !i.allergens_present.includes('nuts') && i.allergens_free_of.includes('nuts')),
      'Every recommended item must be verified nut-free',
    );
    return `Refused unverified "Liwa Khalas Date Tart", created ${check.escalationTicketId}, returned ${check.safeVerifiedItems.length} verified nut-free dishes`;
  });

  // 6. Multilingual Concierge Determinism (EN + AR)
  await runTest('6. Multilingual concierge deterministic tool routing (EN + AR)', async () => {
    const enRes = await handleConciergeMessage({ message: 'Do you have nut-free and gluten-free dishes?', lang: 'en' });
    const arRes = await handleConciergeMessage({ message: 'هل توجد أطباق خالية من المكسرات؟', lang: 'ar' });
    assert(
      enRes.toolUsed === 'recommendVerifiedAllergenSafeMenu' && arRes.toolUsed === 'recommendVerifiedAllergenSafeMenu',
      `Unexpected tools: ${enRes.toolUsed} / ${arRes.toolUsed}`,
    );
    assert(enRes.lang === 'en' && arRes.lang === 'ar', `Language mismatch: ${enRes.lang} / ${arRes.lang}`);
    return `EN & AR routed deterministically to recommendVerifiedAllergenSafeMenu`;
  });

  // 7. Simulated POS Outbox Retry, Dead-Letter & Replay
  await runTest('7. Simulated POS outbox failure injection, dead-letter & replay', async () => {
    const ord = await createValidatedOrder({
      tableCode: 'T5',
      discountFils: 0,
      items: [{ sku: 'BEV-LIME-MINT', quantity: 1 }],
    });
    assert(ord.kind === 'created', 'Order creation failed');

    await processPosOutbox({ forceFail: true });
    await processPosOutbox({ forceFail: true });
    const third = await processPosOutbox({ forceFail: true });
    assert(third.deadLettered >= 1, `Event should reach dead_letter after max_attempts, got ${JSON.stringify(third)}`);

    const replayed = await replayPosDeadLetter(ord.posEventId, { id: 'mgr-1', role: 'manager' });
    assert(replayed.ok, 'Dead-letter replay failed');
    return `Event ${ord.posEventId} failed 3x -> dead_letter -> replayed -> delivered`;
  });

  // 8. 90-Day Synthetic Demand Forecasting Backtest (WAPE & MAE)
  await runTest('8. 90-day synthetic demand forecast backtest (WAPE & MAE)', async () => {
    const fc = await computeDemandForecast();
    assert(fc.trainingShifts + fc.holdoutShifts === 180, 'Expected 180 shifts (90 days x 2 shifts)');
    assert(fc.next7Days.length === 14, 'Expected 14 forward shift predictions (7 days x 2)');
    assert(fc.backtestMetrics.overallWapePct < 20, `WAPE too high: ${fc.backtestMetrics.overallWapePct}%`);
    return `180 shifts (${fc.trainingShifts} train / ${fc.holdoutShifts} holdout) · WAPE ${fc.backtestMetrics.overallWapePct}% · MAE ${fc.backtestMetrics.overallMaeCovers} covers`;
  });

  // 9. SHA-256 Audit Chain Integrity & Tamper Detection
  await runTest('9. SHA-256 audit chain verification & tamper detection', async () => {
    const validBefore = await verifyAuditChain();
    assert(validBefore.valid && validBefore.checkedCount >= 10, `Audit chain invalid before tamper test: ${JSON.stringify(validBefore)}`);

    const target = await query<{ id: string; payload: Record<string, unknown> }>(
      `SELECT id, payload FROM audit_logs ORDER BY id DESC LIMIT 1`,
    );
    const row = target.rows[0];
    await query(`UPDATE audit_logs SET payload = $1::jsonb WHERE id = $2`, [
      JSON.stringify({ ...row.payload, tampered: true }),
      row.id,
    ]);
    const tamperedCheck = await verifyAuditChain();
    assert(!tamperedCheck.valid && tamperedCheck.brokenAtId === String(row.id), 'Audit chain failed to detect tampering!');

    await query(`UPDATE audit_logs SET payload = $1::jsonb WHERE id = $2`, [
      JSON.stringify(row.payload),
      row.id,
    ]);
    const validAfter = await verifyAuditChain();
    assert(validAfter.valid, 'Audit chain failed to verify after restore');
    return `${validBefore.checkedCount} entries verified; deliberate tamper at #${row.id} detected immediately`;
  });

  const passedCount = results.filter((r) => r.passed).length;
  console.log('\n=== AIVaiter Platform Invariants & Benchmarks ===');
  for (const r of results) {
    console.log(`${r.passed ? 'PASS' : 'FAIL'} [${r.durationMs}ms] ${r.name}`);
    console.log(`     -> ${r.detail}`);
  }
  console.log(`\nSUMMARY: ${passedCount}/${results.length} passed`);

  await initSchemaAndSeed(true);
  await closePool();

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
