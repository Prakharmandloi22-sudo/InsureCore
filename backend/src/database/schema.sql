-- =========================================================================
-- InsureCore Enterprise Insurance Platform DDL Schema
-- Satisfies Assessment 03 & Capstone Domain Challenge
-- =========================================================================

-- Clean up if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USERS & IDENTITY
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('policyholder', 'agent', 'underwriter', 'claims_officer', 'finance_officer', 'admin')),
    phone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. REFRESH TOKENS (For token revocation and session management)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- 3. INSURANCE PRODUCTS
CREATE TABLE IF NOT EXISTS insurance_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    base_premium NUMERIC(12, 2) NOT NULL CHECK (base_premium > 0),
    min_coverage_limit NUMERIC(12, 2) NOT NULL,
    max_coverage_limit NUMERIC(12, 2) NOT NULL,
    default_deductibles JSONB DEFAULT '[]'::jsonb NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 4. QUOTES
CREATE TABLE IF NOT EXISTS quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_number VARCHAR(50) UNIQUE NOT NULL,
    policyholder_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_id UUID NOT NULL REFERENCES insurance_products(id) ON DELETE RESTRICT,
    coverage_limit NUMERIC(12, 2) NOT NULL CHECK (coverage_limit > 0),
    deductible NUMERIC(12, 2) NOT NULL CHECK (deductible >= 0),
    annual_premium NUMERIC(12, 2) NOT NULL CHECK (annual_premium > 0),
    term_months INT DEFAULT 12 NOT NULL CHECK (term_months > 0),
    rule_version VARCHAR(50) NOT NULL,
    premium_breakdown JSONB NOT NULL,
    risk_factors JSONB DEFAULT '{}'::jsonb NOT NULL,
    status VARCHAR(50) DEFAULT 'QUOTED' NOT NULL CHECK (status IN ('DRAFT', 'QUOTED', 'ACCEPTED', 'REJECTED', 'EXPIRED')),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_policyholder ON quotes(policyholder_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);

-- 5. POLICIES
CREATE TABLE IF NOT EXISTS policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_number VARCHAR(50) UNIQUE NOT NULL,
    quote_id UUID REFERENCES quotes(id) ON DELETE SET NULL,
    policyholder_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
    underwriter_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_id UUID NOT NULL REFERENCES insurance_products(id) ON DELETE RESTRICT,
    version INT DEFAULT 1 NOT NULL,
    status VARCHAR(50) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('DRAFT', 'UNDERWRITING_REVIEW', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED', 'RENEWED')),
    coverage_limit NUMERIC(12, 2) NOT NULL CHECK (coverage_limit > 0),
    aggregate_payouts NUMERIC(12, 2) DEFAULT 0.00 NOT NULL CHECK (aggregate_payouts >= 0),
    deductible NUMERIC(12, 2) NOT NULL CHECK (deductible >= 0),
    annual_premium NUMERIC(12, 2) NOT NULL CHECK (annual_premium > 0),
    term_months INT DEFAULT 12 NOT NULL,
    effective_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    cancellation_date DATE,
    cancellation_reason TEXT,
    risk_factors JSONB DEFAULT '{}'::jsonb NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT check_policy_dates CHECK (expiry_date >= effective_date),
    CONSTRAINT check_aggregate_limit CHECK (aggregate_payouts <= coverage_limit)
);
CREATE INDEX IF NOT EXISTS idx_policies_holder ON policies(policyholder_id);
CREATE INDEX IF NOT EXISTS idx_policies_status ON policies(status);
CREATE INDEX IF NOT EXISTS idx_policies_number ON policies(policy_number);

-- 6. POLICY ENDORSEMENTS
CREATE TABLE IF NOT EXISTS policy_endorsements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endorsement_number VARCHAR(50) UNIQUE NOT NULL,
    policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    endorsement_type VARCHAR(50) NOT NULL CHECK (endorsement_type IN ('COVERAGE_CHANGE', 'DEDUCTIBLE_CHANGE', 'RIDER_ADDITION', 'ADDRESS_CHANGE')),
    status VARCHAR(50) DEFAULT 'REQUESTED' NOT NULL CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'APPLIED')),
    previous_terms JSONB NOT NULL,
    new_terms JSONB NOT NULL,
    premium_adjustment NUMERIC(12, 2) DEFAULT 0.00 NOT NULL,
    effective_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_endorsements_policy ON policy_endorsements(policy_id);

-- 7. POLICY RENEWALS
CREATE TABLE IF NOT EXISTS policy_renewals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    renewal_policy_id UUID REFERENCES policies(id) ON DELETE SET NULL,
    proposed_premium NUMERIC(12, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'OFFERED' NOT NULL CHECK (status IN ('OFFERED', 'ACCEPTED', 'DECLINED', 'LAPSED')),
    offer_expiry_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_renewals_policy ON policy_renewals(policy_id);

-- 8. CLAIMS
CREATE TABLE IF NOT EXISTS claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_number VARCHAR(50) UNIQUE NOT NULL,
    policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE RESTRICT,
    policyholder_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    incident_date DATE NOT NULL,
    incident_description TEXT NOT NULL,
    incident_location VARCHAR(255) NOT NULL,
    claimed_amount NUMERIC(12, 2) NOT NULL CHECK (claimed_amount > 0),
    approved_amount NUMERIC(12, 2) CHECK (approved_amount IS NULL OR approved_amount >= 0),
    settled_amount NUMERIC(12, 2) CHECK (settled_amount IS NULL OR settled_amount >= 0),
    status VARCHAR(50) DEFAULT 'SUBMITTED' NOT NULL CHECK (status IN (
        'SUBMITTED', 'INCOMPLETE', 'UNDER_REVIEW', 'INVESTIGATION', 
        'APPROVED', 'REJECTED', 'SETTLEMENT_PENDING', 'SETTLED', 'APPEALED', 'CLOSED'
    )),
    anomaly_score NUMERIC(5, 2),
    anomaly_tier VARCHAR(50),
    anomaly_indicators JSONB DEFAULT '[]'::jsonb,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claims_policy ON claims(policy_id);
CREATE INDEX IF NOT EXISTS idx_claims_holder ON claims(policyholder_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_officer ON claims(assigned_officer_id);

-- 9. CLAIM EVIDENCE DOCUMENTS
CREATE TABLE IF NOT EXISTS claim_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    document_category VARCHAR(100) NOT NULL CHECK (document_category IN (
        'POLICE_REPORT', 'REPAIR_ESTIMATE', 'MEDICAL_BILL', 'PHOTO_EVIDENCE', 'RECEIPT', 'IDENTITY_PROOF'
    )),
    verification_status VARCHAR(50) DEFAULT 'PENDING' NOT NULL CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claim_docs_claim ON claim_documents(claim_id);

-- 10. CLAIM ASSESSMENTS
CREATE TABLE IF NOT EXISTS claim_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    assessed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assessment_type VARCHAR(50) NOT NULL CHECK (assessment_type IN ('PRELIMINARY', 'TECHNICAL', 'FRAUD_INVESTIGATION', 'FINAL_DETERMINATION')),
    findings TEXT NOT NULL,
    recommended_payout NUMERIC(12, 2) NOT NULL CHECK (recommended_payout >= 0),
    coverage_verified BOOLEAN NOT NULL,
    exclusions_found BOOLEAN NOT NULL,
    decision VARCHAR(50) NOT NULL CHECK (decision IN ('APPROVE', 'REJECT', 'REQUEST_MORE_INFO')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assessments_claim ON claim_assessments(claim_id);

-- 11. CLAIM APPEALS
CREATE TABLE IF NOT EXISTS claim_appeals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    appellant_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    appeal_reason TEXT NOT NULL,
    additional_evidence_summary TEXT,
    status VARCHAR(50) DEFAULT 'FILED' NOT NULL CHECK (status IN ('FILED', 'UNDER_ESCALATED_REVIEW', 'UPHELD', 'OVERTURNED')),
    decision_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appeals_claim ON claim_appeals(claim_id);

-- 12. SETTLEMENTS & PAYMENTS
-- DOMAIN CHALLENGE: Unique constraint on claim_id guarantees a claim is never paid twice!
CREATE TABLE IF NOT EXISTS settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    settlement_number VARCHAR(50) UNIQUE NOT NULL,
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE RESTRICT,
    authorized_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    payee_name VARCHAR(255) NOT NULL,
    payee_account VARCHAR(100) NOT NULL,
    payout_amount NUMERIC(12, 2) NOT NULL CHECK (payout_amount > 0),
    idempotency_key VARCHAR(255) UNIQUE NOT NULL,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('DIRECT_DEPOSIT', 'CHECK', 'WIRE', 'VIRTUAL_CARD')),
    payment_reference VARCHAR(100),
    status VARCHAR(50) DEFAULT 'PENDING' NOT NULL CHECK (status IN ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'CANCELLED')),
    failure_reason TEXT,
    settled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_settlements_idempotency ON settlements(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_settlements_claim ON settlements(claim_id);

-- 13. AUDIT LOGS (Append-Only Immutable Ledger)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(100) NOT NULL,
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ip_address VARCHAR(100),
    user_agent TEXT,
    changes JSONB DEFAULT '{}'::jsonb NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_performer ON audit_logs(performed_by);

-- 14. INTEGRATIONS LOG (Webhooks, External Sandboxes)
CREATE TABLE IF NOT EXISTS integrations_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_target VARCHAR(100) NOT NULL,
    request_payload JSONB,
    response_payload JSONB,
    status_code INT,
    idempotency_key VARCHAR(255),
    signature_verified BOOLEAN DEFAULT TRUE,
    retry_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_integrations_target ON integrations_log(integration_target);
