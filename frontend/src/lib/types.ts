export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'policyholder' | 'agent' | 'underwriter' | 'claims_officer' | 'finance_officer' | 'admin';
  phone?: string;
  kyc_status: string;
  status: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  base_premium: number;
  min_coverage: number;
  max_coverage: number;
  default_deductible: number;
  rules_version: string;
}

export interface Quote {
  id: string;
  quote_number: string;
  user_id: string;
  agent_id?: string;
  product_id: string;
  total_sum_insured: number;
  deductible: number;
  calculated_premium: number;
  status: string;
  rating_engine_version: string;
  expires_at: string;
  created_at: string;
}

export interface Policy {
  id: string;
  policy_number: string;
  quote_id: string;
  policyholder_id: string;
  product_id: string;
  status: string;
  start_date: string;
  end_date: string;
  total_sum_insured: number;
  annual_premium: number;
  payment_frequency: string;
  deductible: number;
  terms_version: string;
}

export interface Claim {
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
  created_at: string;
  evidence?: ClaimEvidence[];
  assessments?: any[];
  appeals?: any[];
  settlement?: Settlement;
}

export interface ClaimEvidence {
  id: string;
  claim_id: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  file_hash: string;
  document_type: string;
  status: string;
  notes?: string;
  created_at: string;
}

export interface Settlement {
  id: string;
  settlement_number: string;
  claim_id: string;
  processed_by_finance_id: string;
  payout_amount: number;
  payment_method: string;
  transaction_reference: string;
  status: string;
  idempotency_key: string;
  paid_at?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_id?: string;
  actor_role?: string;
  old_state?: any;
  new_state?: any;
  ip_address?: string;
  timestamp: string;
}
