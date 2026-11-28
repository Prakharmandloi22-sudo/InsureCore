import { v4 as uuidv4 } from 'uuid';
import { db, SettlementRecord, ClaimRecord } from '../database/db';
import { IntegrationService } from './integrationService';

export class SettlementService {
  public static async executePayout(params: {
    claimId: string;
    financeOfficerId: string;
    idempotencyKey: string;
    paymentMethod: string;
    overrideAmount?: number;
  }): Promise<SettlementRecord> {
    const { claimId, financeOfficerId, idempotencyKey, paymentMethod } = params;

    // 1. Idempotency Check: if same key exists, return previous result
    const existingKeyRecord = db.idempotencyKeys.get(idempotencyKey);
    if (existingKeyRecord && existingKeyRecord.response_body) {
      return existingKeyRecord.response_body as SettlementRecord;
    }

    // 2. Concurrency Lock: acquire lock on the claim to prevent concurrent double settlements
    const lockAcquired = await db.acquireClaimLock(claimId);
    if (!lockAcquired) {
      const err: any = new Error('Claim is currently being processed by another settlement worker.');
      err.code = 'CONCURRENT_CLAIM_PROCESSING';
      err.status = 409;
      throw err;
    }

    try {
      const claim = db.claims.get(claimId);
      if (!claim) {
        const err: any = new Error(`Claim '${claimId}' not found.`);
        err.code = 'NOT_FOUND';
        err.status = 404;
        throw err;
      }

      // 3. Domain Constraint Check: Claim must not be paid twice!
      const existingSettlement = Array.from(db.settlements.values()).find(
        (s) => s.claim_id === claimId && s.status === 'completed'
      );
      if (existingSettlement || claim.status === 'settled') {
        const err: any = new Error(
          `Claim '${claim.claim_number}' has already been settled and paid. Double settlement is strictly prohibited.`
        );
        err.code = 'CLAIM_ALREADY_SETTLED';
        err.status = 400;
        throw err;
      }

      // 4. Status Check: Must be approved to settle
      if (claim.status !== 'approved') {
        const err: any = new Error(
          `Only approved claims can be settled. Current claim status is '${claim.status}'.`
        );
        err.code = 'CLAIM_NOT_APPROVED';
        err.status = 400;
        throw err;
      }

      const payoutAmount = params.overrideAmount !== undefined ? params.overrideAmount : claim.payable_amount;
      if (payoutAmount <= 0) {
        const err: any = new Error('Payable amount must be greater than zero for settlement disbursement.');
        err.code = 'ZERO_PAYABLE_AMOUNT';
        err.status = 400;
        throw err;
      }

      // 5. External payment gateway integration simulation
      const claimant = db.users.get(claim.claimant_id);
      const paymentResult = await IntegrationService.processPayment({
        recipientName: claimant ? claimant.full_name : 'Policyholder',
        amount: payoutAmount,
        currency: 'USD',
        idempotencyKey,
      });

      const now = new Date().toISOString();
      const settlement: SettlementRecord = {
        id: `stl_${uuidv4().substring(0, 8)}`,
        settlement_number: `STL-2026-${Math.floor(10000 + Math.random() * 90000)}`,
        claim_id: claim.id,
        processed_by_finance_id: financeOfficerId,
        payout_amount: payoutAmount,
        payment_method: paymentMethod || 'direct_deposit',
        transaction_reference: paymentResult.transactionReference,
        status: 'completed',
        idempotency_key: idempotencyKey,
        paid_at: now,
        created_at: now,
        updated_at: now,
      };

      db.settlements.set(settlement.id, settlement);

      // Transition claim state to SETTLED
      claim.status = 'settled';
      claim.closed_at = now;
      claim.version += 1;
      claim.updated_at = now;

      // Update idempotency cache
      db.idempotencyKeys.set(idempotencyKey, {
        key: idempotencyKey,
        scope: 'settlements',
        response_code: 200,
        response_body: settlement,
        locked_until: now,
        created_at: now,
      });

      db.logAudit({
        entity_type: 'settlement',
        entity_id: settlement.id,
        action: 'EXECUTE_PAYOUT',
        actor_id: financeOfficerId,
        actor_role: 'finance_officer',
        new_state: {
          settlement_id: settlement.id,
          payout_amount: settlement.payout_amount,
          transaction_reference: settlement.transaction_reference,
          claim_id: claim.id,
        },
      });

      return settlement;
    } finally {
      db.releaseClaimLock(claimId);
    }
  }

  public static async listSettlements(): Promise<SettlementRecord[]> {
    return Array.from(db.settlements.values());
  }

  public static async getSettlementById(id: string): Promise<SettlementRecord> {
    const settlement = db.settlements.get(id);
    if (!settlement) {
      const err: any = new Error(`Settlement '${id}' not found.`);
      err.code = 'NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return settlement;
  }
}
