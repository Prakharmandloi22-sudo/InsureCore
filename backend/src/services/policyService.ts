import { v4 as uuidv4 } from 'uuid';
import { db, PolicyRecord, PolicyEndorsementRecord, PolicyRenewalRecord } from '../database/db';

export class PolicyService {
  public static async listPolicies(userId?: string, role?: string): Promise<PolicyRecord[]> {
    const all = Array.from(db.policies.values());
    if (role === 'policyholder' && userId) {
      return all.filter((p) => p.policyholder_id === userId);
    }
    return all;
  }

  public static async getPolicyById(id: string): Promise<PolicyRecord> {
    const policy = db.policies.get(id);
    if (!policy) {
      const err: any = new Error(`Policy '${id}' not found.`);
      err.code = 'NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return policy;
  }

  public static async requestEndorsement(policyId: string, userId: string, data: {
    endorsementType: string;
    changes: any;
    effectiveDate: string;
    premiumDelta?: number;
  }): Promise<PolicyEndorsementRecord> {
    const policy = await this.getPolicyById(policyId);
    if (policy.status !== 'active') {
      const err: any = new Error('Endorsements can only be requested on active policies.');
      err.code = 'POLICY_NOT_ACTIVE';
      err.status = 400;
      throw err;
    }

    const endorsement: PolicyEndorsementRecord = {
      id: `end_${uuidv4().substring(0, 8)}`,
      policy_id: policy.id,
      endorsement_number: `END-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      requested_by_user_id: userId,
      endorsement_type: data.endorsementType,
      changes: data.changes,
      premium_delta: data.premiumDelta || 0,
      status: 'requested',
      effective_date: data.effectiveDate,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    db.policyEndorsements.set(endorsement.id, endorsement);
    return endorsement;
  }

  public static async approveEndorsement(endorsementId: string, underwriterId: string): Promise<PolicyEndorsementRecord> {
    const endorsement = db.policyEndorsements.get(endorsementId);
    if (!endorsement) {
      const err: any = new Error('Endorsement request not found.');
      err.code = 'NOT_FOUND';
      err.status = 404;
      throw err;
    }

    const policy = db.policies.get(endorsement.policy_id)!;
    endorsement.status = 'approved';
    endorsement.approved_by_user_id = underwriterId;
    endorsement.updated_at = new Date().toISOString();

    // Apply changes to policy
    if (endorsement.premium_delta) {
      policy.annual_premium += endorsement.premium_delta;
    }
    if (endorsement.changes?.total_sum_insured) {
      policy.total_sum_insured = endorsement.changes.total_sum_insured;
    }
    if (endorsement.changes?.deductible) {
      policy.deductible = endorsement.changes.deductible;
    }
    policy.updated_at = new Date().toISOString();

    return endorsement;
  }

  public static async requestRenewal(policyId: string): Promise<PolicyRenewalRecord> {
    const policy = await this.getPolicyById(policyId);
    const prevEndDate = new Date(policy.end_date);
    const newStartDate = new Date(prevEndDate.getTime() + 24 * 60 * 60 * 1000);
    const newEndDate = new Date(newStartDate.getFullYear() + 1, newStartDate.getMonth(), newStartDate.getDate());

    const renewal: PolicyRenewalRecord = {
      id: `rnw_${uuidv4().substring(0, 8)}`,
      policy_id: policy.id,
      renewal_number: `RNW-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      previous_end_date: policy.end_date,
      new_start_date: newStartDate.toISOString().split('T')[0],
      new_end_date: newEndDate.toISOString().split('T')[0],
      renewal_premium: Math.round(policy.annual_premium * 1.03 * 100) / 100, // standard 3% inflation renewal
      status: 'offered',
      offered_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    };

    db.policyRenewals.set(renewal.id, renewal);
    return renewal;
  }
}
