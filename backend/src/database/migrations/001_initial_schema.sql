-- ============================================================
-- Migration 001: Initial Schema - InsureCore Platform
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL CHECK (role IN ('policyholder', 'agent', 'underwriter', 'claims_officer', 'finance_officer', 'admin')),
    phone VARCHAR(32),
    kyc_status VARCHAR(32) DEFAULT 'pending' CHECK (kyc_status IN ('pending', 'verified', 'rejected')),
    status VARCHAR(32) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Insured Parties Profile Table
CREATE TABLE IF NOT EXISTS insured_parties (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_of_birth DATE NOT NULL,
    national_id VARCHAR(64) UNIQUE NOT NULL,
    address JSONB NOT NULL DEFAULT '{}'::jsonb,
    employment_status VARCHAR(64) DEFAULT 'employed',
    risk_tier VARCHAR(16) DEFAULT 'standard' CHECK (risk_tier IN ('preferred', 'standard', 'substandard', 'high_risk')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Products Table
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL CHECK (category IN ('auto', 'property', 'life', 'health')),
    description TEXT,
    base_premium NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    min_coverage NUMERIC(14, 2) NOT NULL,
    max_coverage NUMERIC(14, 2) NOT NULL,
    default_deductible NUMERIC(10, 2) NOT NULL DEFAULT 500.00,
    rules_version VARCHAR(32) NOT NULL DEFAULT 'v1.0.0',
    status VARCHAR(32) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'deprecated')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Coverage Options Table
CREATE TABLE IF NOT EXISTS coverage_options (
    id VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(64) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    coverage_type VARCHAR(64) NOT NULL CHECK (coverage_type IN ('mandatory', 'optional', 'endorsement_only')),
    min_limit NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    max_limit NUMERIC(14, 2) NOT NULL,
    default_limit NUMERIC(14, 2) NOT NULL,
    default_deductible NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    rate_factor NUMERIC(6, 4) NOT NULL DEFAULT 1.0000,
    is_mandatory BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_coverage_code UNIQUE(product_id, code)
);

-- 5. Rating Rules Table
CREATE TABLE IF NOT EXISTS rating_rules (
    id VARCHAR(64) PRIMARY KEY,
    version VARCHAR(32) NOT NULL,
    product_code VARCHAR(32) NOT NULL,
    parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(32) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'deprecated')),
    approved_by VARCHAR(64) REFERENCES users(id),
    effective_date TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_rule_version_product UNIQUE(version, product_code)
);

-- 6. Quotes Table
CREATE TABLE IF NOT EXISTS quotes (
    id VARCHAR(64) PRIMARY KEY,
    quote_number VARCHAR(64) UNIQUE NOT NULL,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    agent_id VARCHAR(64) REFERENCES users(id),
    product_id VARCHAR(64) NOT NULL REFERENCES products(id),
    selected_coverages JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_sum_insured NUMERIC(14, 2) NOT NULL,
    deductible NUMERIC(10, 2) NOT NULL,
    calculated_premium NUMERIC(12, 2) NOT NULL,
    status VARCHAR(32) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'expired', 'converted')),
    rating_engine_version VARCHAR(32) NOT NULL DEFAULT 'v1.0.0',
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Policies Table
CREATE TABLE IF NOT EXISTS policies (
    id VARCHAR(64) PRIMARY KEY,
    policy_number VARCHAR(64) UNIQUE NOT NULL,
    quote_id VARCHAR(64) UNIQUE NOT NULL REFERENCES quotes(id),
    policyholder_id VARCHAR(64) NOT NULL REFERENCES users(id),
    underwriter_id VARCHAR(64) REFERENCES users(id),
    product_id VARCHAR(64) NOT NULL REFERENCES products(id),
    status VARCHAR(32) DEFAULT 'active' CHECK (status IN ('pending_issuance', 'active', 'expired', 'cancelled', 'suspended')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_sum_insured NUMERIC(14, 2) NOT NULL,
    annual_premium NUMERIC(12, 2) NOT NULL,
    payment_frequency VARCHAR(32) DEFAULT 'annual' CHECK (payment_frequency IN ('monthly', 'quarterly', 'annual')),
    deductible NUMERIC(10, 2) NOT NULL,
    terms_version VARCHAR(32) NOT NULL DEFAULT 'v1.0.0',
    issued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_policy_dates CHECK (end_date > start_date)
);

-- 8. Policy Endorsements Table
CREATE TABLE IF NOT EXISTS policy_endorsements (
    id VARCHAR(64) PRIMARY KEY,
    policy_id VARCHAR(64) NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    endorsement_number VARCHAR(64) UNIQUE NOT NULL,
    requested_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    approved_by_user_id VARCHAR(64) REFERENCES users(id),
    endorsement_type VARCHAR(64) NOT NULL CHECK (endorsement_type IN ('coverage_increase', 'coverage_decrease', 'deductible_change', 'address_change', 'beneficiary_update')),
    changes JSONB NOT NULL DEFAULT '{}'::jsonb,
    premium_delta NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(32) DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'applied')),
    effective_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Policy Renewals Table
CREATE TABLE IF NOT EXISTS policy_renewals (
    id VARCHAR(64) PRIMARY KEY,
    policy_id VARCHAR(64) NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    renewal_number VARCHAR(64) UNIQUE NOT NULL,
    previous_end_date DATE NOT NULL,
    new_start_date DATE NOT NULL,
    new_end_date DATE NOT NULL,
    renewal_premium NUMERIC(12, 2) NOT NULL,
    status VARCHAR(32) DEFAULT 'offered' CHECK (status IN ('offered', 'accepted', 'declined', 'expired')),
    offered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    accepted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_renewal_dates CHECK (new_end_date > new_start_date)
);

-- 10. Claims Table (With explicit version column for optimistic concurrency control)
CREATE TABLE IF NOT EXISTS claims (
    id VARCHAR(64) PRIMARY KEY,
    claim_number VARCHAR(64) UNIQUE NOT NULL,
    policy_id VARCHAR(64) NOT NULL REFERENCES policies(id),
    claimant_id VARCHAR(64) NOT NULL REFERENCES users(id),
    assigned_officer_id VARCHAR(64) REFERENCES users(id),
    incident_date DATE NOT NULL,
    reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
    claim_type VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    claimed_amount NUMERIC(14, 2) NOT NULL CHECK (claimed_amount > 0),
    approved_amount NUMERIC(14, 2) DEFAULT 0.00 CHECK (approved_amount >= 0),
    deductible_applied NUMERIC(10, 2) DEFAULT 0.00,
    payable_amount NUMERIC(14, 2) DEFAULT 0.00 CHECK (payable_amount >= 0),
    status VARCHAR(32) DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'evidence_requested', 'approved', 'rejected', 'appealed', 'settled', 'closed')),
    rejection_reason TEXT,
    closed_at TIMESTAMP WITH TIME ZONE,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. Claim Evidence / Documents Table
CREATE TABLE IF NOT EXISTS claim_evidence (
    id VARCHAR(64) PRIMARY KEY,
    claim_id VARCHAR(64) NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    uploaded_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(512) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    mime_type VARCHAR(128) NOT NULL,
    file_hash VARCHAR(128) NOT NULL,
    document_type VARCHAR(64) NOT NULL CHECK (document_type IN ('incident_report', 'medical_bill', 'police_report', 'receipt', 'photo', 'repair_estimate', 'id_proof', 'other')),
    status VARCHAR(32) DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'verified', 'rejected')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Claim Assessments Table
CREATE TABLE IF NOT EXISTS claim_assessments (
    id VARCHAR(64) PRIMARY KEY,
    claim_id VARCHAR(64) NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    officer_id VARCHAR(64) NOT NULL REFERENCES users(id),
    decision VARCHAR(32) NOT NULL CHECK (decision IN ('approve', 'reject', 'request_more_info')),
    assessment_notes TEXT NOT NULL,
    calculated_payable_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    coverage_verification JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Claim Appeals Table
CREATE TABLE IF NOT EXISTS claim_appeals (
    id VARCHAR(64) PRIMARY KEY,
    claim_id VARCHAR(64) NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    submitted_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    additional_evidence_notes TEXT,
    status VARCHAR(32) DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'overturned', 'upheld')),
    reviewed_by_user_id VARCHAR(64) REFERENCES users(id),
    decision_notes TEXT,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. Settlements Table (CRITICAL DOMAIN RULE: UNIQUE constraint on claim_id!)
CREATE TABLE IF NOT EXISTS settlements (
    id VARCHAR(64) PRIMARY KEY,
    settlement_number VARCHAR(64) UNIQUE NOT NULL,
    claim_id VARCHAR(64) UNIQUE NOT NULL REFERENCES claims(id),
    processed_by_finance_id VARCHAR(64) NOT NULL REFERENCES users(id),
    payout_amount NUMERIC(14, 2) NOT NULL CHECK (payout_amount > 0),
    payment_method VARCHAR(32) NOT NULL CHECK (payment_method IN ('bank_transfer', 'cheque', 'direct_deposit', 'instant_payout')),
    transaction_reference VARCHAR(128) UNIQUE NOT NULL,
    status VARCHAR(32) DEFAULT 'processing' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    idempotency_key VARCHAR(128) UNIQUE NOT NULL,
    paid_at TIMESTAMP WITH TIME ZONE,
    failure_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. Payment Transactions Table
CREATE TABLE IF NOT EXISTS payment_transactions (
    id VARCHAR(64) PRIMARY KEY,
    reference VARCHAR(128) UNIQUE NOT NULL,
    type VARCHAR(32) NOT NULL CHECK (type IN ('premium_collection', 'claim_settlement', 'endorsement_charge', 'refund')),
    amount NUMERIC(14, 2) NOT NULL,
    status VARCHAR(32) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    gateway_response JSONB NOT NULL DEFAULT '{}'::jsonb,
    idempotency_key VARCHAR(128) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 16. Idempotency Keys Table
CREATE TABLE IF NOT EXISTS idempotency_keys (
    key VARCHAR(128) PRIMARY KEY,
    scope VARCHAR(64) NOT NULL,
    response_code INTEGER,
    response_body JSONB,
    locked_until TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 17. Immutable Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    actor_id VARCHAR(64) REFERENCES users(id),
    actor_role VARCHAR(32),
    old_state JSONB,
    new_state JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
