import { withTransaction } from '../pg';
import { appendAuditLog } from '../audit';
import { ensureInitialized } from '../seed';
import type { AuthActor } from '../rbac';

export type ApprovalDecisionOutcome =
  | { ok: true; approvalCode: string; status: 'approved' | 'rejected' }
  | { ok: false; status: number; error: string };

/**
 * Manager approval workflow with strict self-approval prevention.
 */
export async function decideManagerApproval(opts: {
  approvalCode: string;
  decision: 'approved' | 'rejected';
  notes?: string;
  actor: AuthActor;
}): Promise<ApprovalDecisionOutcome> {
  await ensureInitialized();

  return withTransaction(async (client) => {
    const res = await client.query<{
      id: number;
      approval_code: string;
      action_type: string;
      entity_type: string;
      entity_id: string;
      payload: Record<string, unknown>;
      requested_by: string;
      status: string;
    }>(
      `SELECT * FROM manager_approvals WHERE approval_code = $1 FOR UPDATE`,
      [opts.approvalCode],
    );

    const approval = res.rows[0];
    if (!approval) {
      return { ok: false, status: 404, error: `Approval ${opts.approvalCode} not found.` };
    }
    if (approval.status !== 'pending') {
      return { ok: false, status: 409, error: `Approval ${opts.approvalCode} is already ${approval.status}.` };
    }

    // Strict self-approval prevention
    if (
      approval.requested_by.toLowerCase() === opts.actor.email.toLowerCase() ||
      approval.requested_by.toLowerCase() === opts.actor.id.toLowerCase()
    ) {
      return {
        ok: false,
        status: 403,
        error: 'Self-approval is prohibited. A different manager must review and decide this request.',
      };
    }

    // Guard against reviving an already-cancelled or non-pending reservation
    if (approval.action_type === 'large_party_override' && approval.entity_type === 'reservation') {
      const targetRes = await client.query<{ status: string }>(
        `SELECT status FROM reservations WHERE reference = $1 FOR UPDATE`,
        [approval.entity_id],
      );
      if (!targetRes.rows[0]) {
        return { ok: false, status: 404, error: `Reservation ${approval.entity_id} no longer exists.` };
      }
      if (targetRes.rows[0].status !== 'pending_approval') {
        return {
          ok: false,
          status: 409,
          error: `Reservation ${approval.entity_id} is already '${targetRes.rows[0].status}' and cannot be changed via approval.`,
        };
      }
    }

    await client.query(
      `UPDATE manager_approvals
       SET status = $1, decided_by = $2, decision_notes = $3, decided_at = NOW()
       WHERE id = $4`,
      [opts.decision, opts.actor.email, opts.notes ?? null, approval.id],
    );

    // Apply domain side-effect atomically
    if (approval.action_type === 'large_party_override' && approval.entity_type === 'reservation') {
      const nextResStatus = opts.decision === 'approved' ? 'confirmed' : 'cancelled';
      await client.query(
        `UPDATE reservations SET status = $1, updated_at = NOW() WHERE reference = $2`,
        [nextResStatus, approval.entity_id],
      );
    } else if (
      approval.action_type === 'allergen_verification' &&
      approval.entity_type === 'menu_item' &&
      opts.decision === 'approved'
    ) {
      const present = Array.isArray(approval.payload.allergens_present) ? approval.payload.allergens_present : [];
      const freeOf = Array.isArray(approval.payload.allergens_free_of) ? approval.payload.allergens_free_of : [];
      await client.query(
        `UPDATE menu_items
         SET allergen_verification_status = 'verified',
             allergens_present = $1::jsonb,
             allergens_free_of = $2::jsonb,
             allergen_verified_by = $3,
             allergen_verified_at = NOW(),
             updated_at = NOW()
         WHERE sku = $4`,
        [JSON.stringify(present), JSON.stringify(freeOf), opts.actor.name, approval.entity_id],
      );
    }

    await appendAuditLog(
      {
        eventType: `approval.${opts.decision}`,
        actorId: opts.actor.id,
        actorRole: opts.actor.role,
        entityType: 'manager_approval',
        entityId: approval.approval_code,
        payload: {
          actionType: approval.action_type,
          targetEntityType: approval.entity_type,
          targetEntityId: approval.entity_id,
          requestedBy: approval.requested_by,
          decidedBy: opts.actor.email,
          notes: opts.notes ?? null,
        },
      },
      client,
    );

    return { ok: true, approvalCode: approval.approval_code, status: opts.decision };
  });
}
