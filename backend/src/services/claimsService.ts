import { v4 as uuidv4 } from 'uuid';
import {
  db,
  ClaimRecord,
  ClaimEvidenceRecord,
  ClaimAssessmentRecord,
  ClaimAppealRecord,
  PolicyRecord,
} from '../database/db';

export class ClaimsService {
  public static async submitClaim(params: {
    policyId: string;
    claimantId: string;
    incidentDate: string;
    claimType: string;
    description: string;
    claimedAmount: number;
    incidentLocation?: string;
  }): Promise<ClaimRecord> {
    const policy = db.policies.get(params.policyId);
    if (!policy) {
      const err: any = new Error(`Policy '${params.policyId}' not found.`);
      err.code = 'POLICY_NOT_FOUND';
      err.status = 404;
      throw err;
    }

    if (policy.status !== 'active') {
      const err: any = new Error(`Policy is not active. Current status: ${policy.status}`);
      err.code = 'POLICY_NOT_ACTIVE';
      err.status = 400;
      throw err;
    }

    // Date eligibility verification (effective <= incident <= expiry)
    const incidentTime = new Date(params.incidentDate).getTime();
    const startTime = new Date(policy.start_date).getTime();
    const endTime = new Date(policy.end_date).getTime();

    if (incidentTime < startTime) {
      const err: any = new Error(
        `Incident date (${params.incidentDate}) occurred prior to policy inception (${policy.start_date}).`
      );
      err.code = 'INCIDENT_PRE_INCEPTION';
      err.status = 400;
      throw err;
    }

    if (incidentTime > endTime) {
      const err: any = new Error(
        `Incident date (${params.incidentDate}) occurred after policy expiration (${policy.end_date}).`
      );
      err.code = 'POLICY_EXPIRED';
      err.status = 400;
      throw err;
    }

    if (params.claimedAmount <= 0) {
      const err: any = new Error('Claimed amount must be greater than zero.');
      err.code = 'INVALID_CLAIM_AMOUNT';
      err.status = 400;
      throw err;
    }

    const now = new Date().toISOString();
    const claim: ClaimRecord = {
      id: `clm_${uuidv4().substring(0, 8)}`,
      claim_number: `CLM-2026-${Math.floor(10000 + Math.random() * 90000)}`,
      policy_id: policy.id,
      claimant_id: params.claimantId,
      incident_date: params.incidentDate,
      reported_date: now.split('T')[0],
      claim_type: params.claimType,
      description: params.description,
      claimed_amount: params.claimedAmount,
      approved_amount: 0,
      deductible_applied: 0,
      payable_amount: 0,
      status: 'submitted',
      version: 1,
      created_at: now,
      updated_at: now,
    };

    db.claims.set(claim.id, claim);

    db.logAudit({
      entity_type: 'claim',
      entity_id: claim.id,
      action: 'SUBMIT_CLAIM',
      actor_id: params.claimantId,
      actor_role: 'policyholder',
      new_state: claim,
    });

    return claim;
  }

  public static async listClaims(userId?: string, role?: string): Promise<ClaimRecord[]> {
    const all = Array.from(db.claims.values());
    if (role === 'policyholder' && userId) {
      return all.filter((c) => c.claimant_id === userId);
    }
    return all;
  }

  public static async getClaimById(id: string): Promise<ClaimRecord> {
    const claim = db.claims.get(id);
    if (!claim) {
      const err: any = new Error(`Claim '${id}' not found.`);
      err.code = 'NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return claim;
  }

  public static async assignOfficer(claimId: string, officerId: string): Promise<ClaimRecord> {
    const claim = await this.getClaimById(claimId);
    claim.assigned_officer_id = officerId;
    if (claim.status === 'submitted') {
      claim.status = 'under_review';
    }
    claim.updated_at = new Date().toISOString();
    claim.version += 1;

    db.logAudit({
      entity_type: 'claim',
      entity_id: claim.id,
      action: 'ASSIGN_OFFICER',
      actor_id: officerId,
      actor_role: 'claims_officer',
      new_state: { assigned_officer_id: officerId, status: claim.status },
    });

    return claim;
  }

  public static async assessClaim(
    claimId: string,
    officerId: string,
    params: {
      notes: string;
      deductibleApplied: number;
      approvedAmount: number;
      isFraudSuspected?: boolean;
    }
  ): Promise<{ claim: ClaimRecord; assessment: ClaimAssessmentRecord }> {
    const claim = await this.getClaimById(claimId);
    const policy = db.policies.get(claim.policy_id)!;

    // Cap approved amount to policy coverage limit
    const cappedApproved = Math.min(params.approvedAmount, policy.total_sum_insured);
    const payable = Math.max(0, cappedApproved - params.deductibleApplied);

    const assessment: ClaimAssessmentRecord = {
      id: `asm_${uuidv4().substring(0, 8)}`,
      claim_id: claim.id,
      officer_id: officerId,
      decision: 'approve',
      assessment_notes: params.notes,
      calculated_payable_amount: payable,
      coverage_verification: {
        deductible_applied: params.deductibleApplied,
        approved_amount: cappedApproved,
      },
      created_at: new Date().toISOString(),
    };

    db.claimAssessments.set(assessment.id, assessment);

    claim.approved_amount = cappedApproved;
    claim.deductible_applied = params.deductibleApplied;
    claim.payable_amount = payable;
    claim.status = 'under_review';
    claim.updated_at = new Date().toISOString();

    return { claim, assessment };
  }

  public static async approveClaim(
    claimId: string,
    officerId: string,
    payableAmount?: number
  ): Promise<ClaimRecord> {
    // Acquire mutex lock to prevent concurrent double-approval
    const lockAcquired = await db.acquireClaimLock(claimId);
    if (!lockAcquired) {
      const err: any = new Error('Claim is currently being processed by another operation. Please retry.');
      err.code = 'CONCURRENT_CLAIM_PROCESSING';
      err.status = 409;
      throw err;
    }

    try {
      const claim = await this.getClaimById(claimId);

      if (['approved', 'settled'].includes(claim.status)) {
        const err: any = new Error(`Claim is already in '${claim.status}' state.`);
        err.code = 'CLAIM_ALREADY_APPROVED';
        err.status = 400;
        throw err;
      }

      if (claim.status !== 'under_review') {
        const err: any = new Error('Claim requires supporting evidence and prior assessment before approval.');
        err.code = 'INVALID_CLAIM_STATE';
        err.status = 400;
        throw err;
      }

      const policy = db.policies.get(claim.policy_id)!;
      const finalPayable = payableAmount !== undefined ? payableAmount : Math.max(0, Math.min(claim.claimed_amount, policy.total_sum_insured) - policy.deductible);

      claim.approved_amount = Math.min(claim.claimed_amount, policy.total_sum_insured);
      claim.deductible_applied = policy.deductible;
      claim.payable_amount = finalPayable;
      claim.status = 'approved';
      claim.version += 1;
      claim.updated_at = new Date().toISOString();

      db.logAudit({
        entity_type: 'claim',
        entity_id: claim.id,
        action: 'APPROVE_CLAIM',
        actor_id: officerId,
        actor_role: 'claims_officer',
        new_state: { status: 'approved', payable_amount: finalPayable },
      });

      return claim;
    } finally {
      db.releaseClaimLock(claimId);
    }
  }

  public static async rejectClaim(
    claimId: string,
    officerId: string,
    reason: string
  ): Promise<ClaimRecord> {
    const claim = await this.getClaimById(claimId);
    if (claim.status === 'settled') {
      const err: any = new Error('Cannot reject an already settled claim.');
      err.code = 'CLAIM_ALREADY_SETTLED';
      err.status = 400;
      throw err;
    }

    claim.status = 'rejected';
    claim.version += 1;
    claim.updated_at = new Date().toISOString();

    db.logAudit({
      entity_type: 'claim',
      entity_id: claim.id,
      action: 'REJECT_CLAIM',
      actor_id: officerId,
      actor_role: 'claims_officer',
      new_state: { status: 'rejected', rejection_reason: reason },
    });

    return claim;
  }

  public static async submitAppeal(
    claimId: string,
    userId: string,
    params: { reason: string; additionalEvidence?: string }
  ): Promise<ClaimAppealRecord> {
    const claim = await this.getClaimById(claimId);
    if (claim.status !== 'rejected') {
      const err: any = new Error('Only rejected claims can be appealed.');
      err.code = 'APPEAL_NOT_PERMITTED';
      err.status = 400;
      throw err;
    }

    const appeal: ClaimAppealRecord = {
      id: `apl_${uuidv4().substring(0, 8)}`,
      claim_id: claim.id,
      submitted_by_user_id: userId,
      reason: params.reason,
      additional_evidence_notes: params.additionalEvidence,
      status: 'pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    db.claimAppeals.set(appeal.id, appeal);
    claim.status = 'appealed';
    claim.updated_at = new Date().toISOString();

    db.logAudit({
      entity_type: 'claim',
      entity_id: claim.id,
      action: 'SUBMIT_APPEAL',
      actor_id: userId,
      actor_role: 'policyholder',
      new_state: { appeal_id: appeal.id, status: 'appealed' },
    });

    return appeal;
  }

  public static async uploadEvidence(
    claimId: string,
    userId: string,
    evidenceData: {
      fileName: string;
      filePath: string;
      fileSizeBytes: number;
      mimeType: string;
      documentType: string;
      notes?: string;
    }
  ): Promise<ClaimEvidenceRecord> {
    const claim = await this.getClaimById(claimId);

    const record: ClaimEvidenceRecord = {
      id: `evd_${uuidv4().substring(0, 8)}`,
      claim_id: claim.id,
      uploaded_by_user_id: userId,
      file_name: evidenceData.fileName,
      file_path: evidenceData.filePath,
      file_size_bytes: evidenceData.fileSizeBytes,
      mime_type: evidenceData.mimeType,
      file_hash: `sha256_${uuidv4().replace(/-/g, '')}`,
      document_type: evidenceData.documentType,
      status: 'pending_review',
      notes: evidenceData.notes,
      created_at: new Date().toISOString(),
    };

    db.claimEvidence.set(record.id, record);

    db.logAudit({
      entity_type: 'claim_evidence',
      entity_id: record.id,
      action: 'UPLOAD_EVIDENCE',
      actor_id: userId,
      actor_role: 'policyholder',
      new_state: { claim_id: claim.id, file_name: record.file_name },
    });

    return record;
  }
}
