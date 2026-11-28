import { v4 as uuidv4 } from 'uuid';

export interface UserRecord {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: 'policyholder' | 'agent' | 'underwriter' | 'claims_officer' | 'finance_officer' | 'admin';
  phone?: string;
  kyc_status: 'pending' | 'verified' | 'rejected';
  status: 'active' | 'suspended' | 'deactivated';
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  code: string;
  name: string;
  category: 'auto' | 'property' | 'life' | 'health';
  description: string;
  base_premium: number;
  min_coverage: number;
  max_coverage: number;
  default_deductible: number;
  rules_version: string;
  status: 'active' | 'inactive' | 'deprecated';
  created_at: string;
}

export interface QuoteRecord {
  id: string;
  quote_number: string;
  user_id: string;
  agent_id?: string;
  product_id: string;
  selected_coverages: any[];
  total_sum_insured: number;
  deductible: number;
  calculated_premium: number;
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'expired' | 'converted';
  rating_engine_version: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface PolicyRecord {
  id: string;
  policy_number: string;
  quote_id: string;
  policyholder_id: string;
  underwriter_id?: string;
  product_id: string;
  status: 'pending_issuance' | 'active' | 'expired' | 'cancelled' | 'suspended';
  start_date: string;
  end_date: string;
  total_sum_insured: number;
  annual_premium: number;
  payment_frequency: 'monthly' | 'quarterly' | 'annual';
  deductible: number;
  terms_version: string;
  issued_at: string;
  created_at: string;
  updated_at: string;
}

export interface PolicyEndorsementRecord {
  id: string;
  policy_id: string;
  endorsement_number: string;
  requested_by_user_id: string;
  approved_by_user_id?: string;
  endorsement_type: string;
  changes: any;
  premium_delta: number;
  status: 'requested' | 'approved' | 'rejected' | 'applied';
  effective_date: string;
  created_at: string;
  updated_at: string;
}

export interface PolicyRenewalRecord {
  id: string;
  policy_id: string;
  renewal_number: string;
  previous_end_date: string;
  new_start_date: string;
  new_end_date: string;
  renewal_premium: number;
  status: 'offered' | 'accepted' | 'declined' | 'expired';
  offered_at: string;
  accepted_at?: string;
  created_at: string;
}

export interface ClaimRecord {
  id: string;
  claim_number: string;
  policy_id: string;
  claimant_id: string;
  assigned_officer_id?: string;
  incident_date: string;
  reported_date: string;
  claim_type: string;
  description: string;
  claimed_amount: number;
  approved_amount: number;
  deductible_applied: number;
  payable_amount: number;
  status: 'submitted' | 'under_review' | 'evidence_requested' | 'approved' | 'rejected' | 'appealed' | 'settled' | 'closed';
  rejection_reason?: string;
  closed_at?: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ClaimEvidenceRecord {
  id: string;
  claim_id: string;
  uploaded_by_user_id: string;
  file_name: string;
  file_path: string;
  file_size_bytes: number;
  mime_type: string;
  file_hash: string;
  document_type: string;
  status: 'pending_review' | 'verified' | 'rejected';
  notes?: string;
  created_at: string;
}

export interface ClaimAssessmentRecord {
  id: string;
  claim_id: string;
  officer_id: string;
  decision: 'approve' | 'reject' | 'request_more_info';
  assessment_notes: string;
  calculated_payable_amount: number;
  coverage_verification: any;
  created_at: string;
}

export interface ClaimAppealRecord {
  id: string;
  claim_id: string;
  submitted_by_user_id: string;
  reason: string;
  additional_evidence_notes?: string;
  status: 'pending' | 'reviewed' | 'overturned' | 'upheld';
  reviewed_by_user_id?: string;
  decision_notes?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SettlementRecord {
  id: string;
  settlement_number: string;
  claim_id: string;
  processed_by_finance_id: string;
  payout_amount: number;
  payment_method: string;
  transaction_reference: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  idempotency_key: string;
  paid_at?: string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRecord {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_id?: string;
  actor_role?: string;
  old_state?: any;
  new_state?: any;
  ip_address?: string;
  user_agent?: string;
  timestamp: string;
}

export interface IdempotencyRecord {
  key: string;
  scope: string;
  response_code: number;
  response_body: any;
  locked_until: string;
  created_at: string;
}

// Transactional In-Memory Storage Engine with Row-Level Locks and Constraints
export class Database {
  private static instance: Database;

  public users: Map<string, UserRecord> = new Map();
  public products: Map<string, ProductRecord> = new Map();
  public quotes: Map<string, QuoteRecord> = new Map();
  public policies: Map<string, PolicyRecord> = new Map();
  public policyEndorsements: Map<string, PolicyEndorsementRecord> = new Map();
  public policyRenewals: Map<string, PolicyRenewalRecord> = new Map();
  public claims: Map<string, ClaimRecord> = new Map();
  public claimEvidence: Map<string, ClaimEvidenceRecord> = new Map();
  public claimAssessments: Map<string, ClaimAssessmentRecord> = new Map();
  public claimAppeals: Map<string, ClaimAppealRecord> = new Map();
  public settlements: Map<string, SettlementRecord> = new Map();
  public idempotencyKeys: Map<string, IdempotencyRecord> = new Map();
  public auditLogs: AuditLogRecord[] = [];

  // Active concurrency mutex locks for claims (to prevent concurrent double-approval or double-payout)
  private claimLocks: Set<string> = new Set();

  private constructor() {
    this.seedDefaultData();
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async acquireClaimLock(claimId: string): Promise<boolean> {
    if (this.claimLocks.has(claimId)) {
      return false; // Lock collision!
    }
    this.claimLocks.add(claimId);
    return true;
  }

  public releaseClaimLock(claimId: string): void {
    this.claimLocks.delete(claimId);
  }

  public logAudit(entry: Omit<AuditLogRecord, 'id' | 'timestamp'>): AuditLogRecord {
    const record: AuditLogRecord = {
      id: `aud_${uuidv4().substring(0, 8)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.auditLogs.unshift(record); // newest first
    return record;
  }

  public seedDefaultData(): void {
    const now = new Date().toISOString();
    const bcryptHash = '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m'; // Password123!

    // Users
    const defaultUsers: UserRecord[] = [
      { id: 'usr_admin_01', email: 'admin@insurecore.io', password_hash: bcryptHash, full_name: 'Alexander Vance (System Admin)', role: 'admin', phone: '+1-555-0100', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_underwriter_01', email: 'underwriter@insurecore.io', password_hash: bcryptHash, full_name: 'Elena Rostova (Lead Underwriter)', role: 'underwriter', phone: '+1-555-0101', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_claims_01', email: 'claims@insurecore.io', password_hash: bcryptHash, full_name: 'Marcus Brody (Senior Claims Officer)', role: 'claims_officer', phone: '+1-555-0102', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_finance_01', email: 'finance@insurecore.io', password_hash: bcryptHash, full_name: 'Fiona Gallagher (Settlement Officer)', role: 'finance_officer', phone: '+1-555-0103', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_agent_01', email: 'agent@insurecore.io', password_hash: bcryptHash, full_name: 'Arthur Pendelton (Licensed Agent)', role: 'agent', phone: '+1-555-0104', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_holder_01', email: 'policyholder1@insurecore.io', password_hash: bcryptHash, full_name: 'Sarah Jenkins (Policyholder)', role: 'policyholder', phone: '+1-555-0105', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
      { id: 'usr_holder_02', email: 'policyholder2@insurecore.io', password_hash: bcryptHash, full_name: 'David Chen (Commercial Policyholder)', role: 'policyholder', phone: '+1-555-0106', kyc_status: 'verified', status: 'active', created_at: now, updated_at: now },
    ];
    for (const u of defaultUsers) this.users.set(u.id, u);

    // Products
    const defaultProducts: ProductRecord[] = [
      { id: 'prd_auto_comp', code: 'AUTO-COMP-01', name: 'Comprehensive Private Motor', category: 'auto', description: 'Full accidental damage, third party liability, theft, and natural perils.', base_premium: 450, min_coverage: 10000, max_coverage: 150000, default_deductible: 500, rules_version: 'v1.0.0', status: 'active', created_at: now },
      { id: 'prd_prop_comm', code: 'PROP-COMM-01', name: 'Commercial Property & Asset All-Risk', category: 'property', description: 'Enterprise building, equipment, fire, flood, and business interruption.', base_premium: 1200, min_coverage: 50000, max_coverage: 2000000, default_deductible: 2500, rules_version: 'v1.0.0', status: 'active', created_at: now },
      { id: 'prd_life_term', code: 'LIFE-TERM-01', name: 'Guaranteed Term Life 20-Year', category: 'life', description: 'Family financial protection with terminal illness benefit.', base_premium: 300, min_coverage: 100000, max_coverage: 1000000, default_deductible: 0, rules_version: 'v1.0.0', status: 'active', created_at: now },
      { id: 'prd_health_prem', code: 'HEALTH-PREM-01', name: 'Executive Global Health & Hospitalization', category: 'health', description: 'Comprehensive inpatient, surgery, medical oncology and emergency evacuation.', base_premium: 800, min_coverage: 50000, max_coverage: 500000, default_deductible: 1000, rules_version: 'v1.0.0', status: 'active', created_at: now },
    ];
    for (const p of defaultProducts) this.products.set(p.id, p);

    // Quotes
    const q1: QuoteRecord = { id: 'qte_001', quote_number: 'QTE-2026-0001', user_id: 'usr_holder_01', agent_id: 'usr_agent_01', product_id: 'prd_auto_comp', selected_coverages: [{ code: 'AUTO_COLLISION', limit: 50000 }, { code: 'AUTO_TP_LIABILITY', limit: 200000 }], total_sum_insured: 50000, deductible: 500, calculated_premium: 1250, status: 'converted', rating_engine_version: 'v1.0.0', expires_at: '2026-12-31T23:59:59Z', created_at: now, updated_at: now };
    const q2: QuoteRecord = { id: 'qte_002', quote_number: 'QTE-2026-0002', user_id: 'usr_holder_02', agent_id: 'usr_agent_01', product_id: 'prd_prop_comm', selected_coverages: [{ code: 'PROP_FIRE_STORM', limit: 500000 }], total_sum_insured: 500000, deductible: 2500, calculated_premium: 4800, status: 'converted', rating_engine_version: 'v1.0.0', expires_at: '2026-12-31T23:59:59Z', created_at: now, updated_at: now };
    this.quotes.set(q1.id, q1);
    this.quotes.set(q2.id, q2);

    // Policies
    const pol1: PolicyRecord = { id: 'pol_001', policy_number: 'POL-AUTO-2026-001', quote_id: 'qte_001', policyholder_id: 'usr_holder_01', underwriter_id: 'usr_underwriter_01', product_id: 'prd_auto_comp', status: 'active', start_date: '2026-01-01', end_date: '2026-12-31', total_sum_insured: 50000, annual_premium: 1250, payment_frequency: 'annual', deductible: 500, terms_version: 'v1.0.0', issued_at: now, created_at: now, updated_at: now };
    const pol2: PolicyRecord = { id: 'pol_002', policy_number: 'POL-PROP-2026-002', quote_id: 'qte_002', policyholder_id: 'usr_holder_02', underwriter_id: 'usr_underwriter_01', product_id: 'prd_prop_comm', status: 'active', start_date: '2026-02-01', end_date: '2027-01-31', total_sum_insured: 500000, annual_premium: 4800, payment_frequency: 'annual', deductible: 2500, terms_version: 'v1.0.0', issued_at: now, created_at: now, updated_at: now };
    const polExpired: PolicyRecord = { id: 'pol_expired_001', policy_number: 'POL-AUTO-2025-099', quote_id: 'qte_001', policyholder_id: 'usr_holder_01', underwriter_id: 'usr_underwriter_01', product_id: 'prd_auto_comp', status: 'expired', start_date: '2025-01-01', end_date: '2025-12-31', total_sum_insured: 45000, annual_premium: 1100, payment_frequency: 'annual', deductible: 500, terms_version: 'v1.0.0', issued_at: '2025-01-01T00:00:00Z', created_at: '2025-01-01T00:00:00Z', updated_at: '2025-12-31T23:59:59Z' };
    this.policies.set(pol1.id, pol1);
    this.policies.set(pol2.id, pol2);
    this.policies.set(polExpired.id, polExpired);

    // Claims
    const clm1: ClaimRecord = { id: 'clm_001', claim_number: 'CLM-2026-00101', policy_id: 'pol_001', claimant_id: 'usr_holder_01', assigned_officer_id: 'usr_claims_01', incident_date: '2026-03-10', reported_date: '2026-03-11', claim_type: 'collision', description: 'Vehicle rear bumper struck while stopped at a pedestrian crossing.', claimed_amount: 3200, approved_amount: 0, deductible_applied: 0, payable_amount: 0, status: 'submitted', version: 1, created_at: now, updated_at: now };
    const clm2: ClaimRecord = { id: 'clm_002', claim_number: 'CLM-2026-00102', policy_id: 'pol_002', claimant_id: 'usr_holder_02', assigned_officer_id: 'usr_claims_01', incident_date: '2026-04-05', reported_date: '2026-04-06', claim_type: 'water_damage', description: 'Overhead commercial supply pipe burst damaging flooring and inventory.', claimed_amount: 12500, approved_amount: 10000, deductible_applied: 2500, payable_amount: 7500, status: 'approved', version: 2, created_at: now, updated_at: now };
    const clm3: ClaimRecord = { id: 'clm_003', claim_number: 'CLM-2026-00103', policy_id: 'pol_001', claimant_id: 'usr_holder_01', assigned_officer_id: 'usr_claims_01', incident_date: '2026-02-14', reported_date: '2026-02-15', claim_type: 'glass_damage', description: 'Windshield stone chip crack while driving on highway.', claimed_amount: 850, approved_amount: 850, deductible_applied: 200, payable_amount: 650, status: 'settled', closed_at: now, version: 3, created_at: now, updated_at: now };
    this.claims.set(clm1.id, clm1);
    this.claims.set(clm2.id, clm2);
    this.claims.set(clm3.id, clm3);

    // Evidence
    const evd1: ClaimEvidenceRecord = { id: 'evd_001', claim_id: 'clm_001', uploaded_by_user_id: 'usr_holder_01', file_name: 'police_report_incident_001.pdf', file_path: '/storage/uploads/police_report_incident_001.pdf', file_size_bytes: 345000, mime_type: 'application/pdf', file_hash: 'sha256_b73f8a02c81e912f', document_type: 'police_report', status: 'verified', notes: 'Official precinct report attached.', created_at: now };
    this.claimEvidence.set(evd1.id, evd1);

    // Settlements
    const stl3: SettlementRecord = { id: 'stl_003', settlement_number: 'STL-2026-0003', claim_id: 'clm_003', processed_by_finance_id: 'usr_finance_01', payout_amount: 650, payment_method: 'direct_deposit', transaction_reference: 'TXN-SETTLE-99210-CLM003', status: 'completed', idempotency_key: 'idemp_settle_clm_003_99812', paid_at: now, created_at: now, updated_at: now };
    this.settlements.set(stl3.id, stl3);

    // Audit entries
    this.logAudit({ entity_type: 'policy', entity_id: 'pol_001', action: 'ISSUE_POLICY', actor_id: 'usr_underwriter_01', actor_role: 'underwriter', new_state: { status: 'active' } });
    this.logAudit({ entity_type: 'claim', entity_id: 'clm_002', action: 'APPROVE_CLAIM', actor_id: 'usr_claims_01', actor_role: 'claims_officer', new_state: { status: 'approved', payable_amount: 7500 } });
    this.logAudit({ entity_type: 'settlement', entity_id: 'stl_003', action: 'EXECUTE_PAYOUT', actor_id: 'usr_finance_01', actor_role: 'finance_officer', new_state: { status: 'completed', payout_amount: 650 } });
  }

  public reset(): void {
    this.users.clear();
    this.products.clear();
    this.quotes.clear();
    this.policies.clear();
    this.policyEndorsements.clear();
    this.policyRenewals.clear();
    this.claims.clear();
    this.claimEvidence.clear();
    this.claimAssessments.clear();
    this.claimAppeals.clear();
    this.settlements.clear();
    this.idempotencyKeys.clear();
    this.auditLogs = [];
    this.claimLocks.clear();
    this.seedDefaultData();
  }
}

export const db = Database.getInstance();
