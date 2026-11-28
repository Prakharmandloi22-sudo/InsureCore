-- ============================================================
-- Seed Data: InsureCore Comprehensive Synthetic Dataset
-- Default Password for all demo accounts: 'Password123!'
-- Bcrypt Hash (cost factor 10): '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m'
-- ============================================================

-- Users
INSERT INTO users (id, email, password_hash, full_name, role, phone, kyc_status, status) VALUES
('usr_admin_01', 'admin@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Alexander Vance (System Admin)', 'admin', '+1-555-0100', 'verified', 'active'),
('usr_underwriter_01', 'underwriter@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Elena Rostova (Lead Underwriter)', 'underwriter', '+1-555-0101', 'verified', 'active'),
('usr_claims_01', 'claims@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Marcus Brody (Senior Claims Officer)', 'claims_officer', '+1-555-0102', 'verified', 'active'),
('usr_finance_01', 'finance@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Fiona Gallagher (Settlement Officer)', 'finance_officer', '+1-555-0103', 'verified', 'active'),
('usr_agent_01', 'agent@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Arthur Pendelton (Licensed Agent)', 'agent', '+1-555-0104', 'verified', 'active'),
('usr_holder_01', 'policyholder1@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'Sarah Jenkins (Policyholder)', '+1-555-0105', 'verified', 'active'),
('usr_holder_02', 'policyholder2@insurecore.io', '$2a$10$wT8KskYdYtZzHnK5yS2m.uR2i1pD2y58iKjM0v0V2S6u4VbBq2G0m', 'David Chen (Commercial Policyholder)', '+1-555-0106', 'verified', 'active')
ON CONFLICT (id) DO NOTHING;

-- Insured Parties
INSERT INTO insured_parties (id, user_id, date_of_birth, national_id, address, employment_status, risk_tier) VALUES
('inp_holder_01', 'usr_holder_01', '1988-06-15', 'NID-9482-1082', '{"street":"742 Evergreen Terrace","city":"Springfield","state":"IL","zip":"62704"}'::jsonb, 'employed', 'preferred'),
('inp_holder_02', 'usr_holder_02', '1979-11-23', 'NID-3391-7721', '{"street":"1200 Market Street, Suite 400","city":"San Francisco","state":"CA","zip":"94102"}'::jsonb, 'self_employed', 'standard')
ON CONFLICT (id) DO NOTHING;

-- Products
INSERT INTO products (id, code, name, category, description, base_premium, min_coverage, max_coverage, default_deductible, rules_version, status) VALUES
('prd_auto_comp', 'AUTO-COMP-01', 'Comprehensive Private Motor', 'auto', 'Full accidental damage, third party liability, theft, and natural peril protection for private vehicles.', 450.00, 10000.00, 150000.00, 500.00, 'v1.0.0', 'active'),
('prd_prop_comm', 'PROP-COMM-01', 'Commercial Property & Asset All-Risk', 'property', 'Enterprise building, equipment, fire, flood, and business interruption protection.', 1200.00, 50000.00, 2000000.00, 2500.00, 'v1.0.0', 'active'),
('prd_life_term', 'LIFE-TERM-01', 'Guaranteed Term Life 20-Year', 'life', 'Direct family financial protection with terminal illness benefit and guaranteed level premium.', 300.00, 100000.00, 1000000.00, 0.00, 'v1.0.0', 'active'),
('prd_health_prem', 'HEALTH-PREM-01', 'Executive Global Health & Hospitalization', 'health', 'Comprehensive inpatient, surgery, medical oncology, outpatient therapy and emergency evacuation.', 800.00, 50000.00, 500000.00, 1000.00, 'v1.0.0', 'active')
ON CONFLICT (id) DO NOTHING;

-- Coverage Options
INSERT INTO coverage_options (id, product_id, code, name, description, coverage_type, min_limit, max_limit, default_limit, default_deductible, rate_factor, is_mandatory) VALUES
('cov_auto_collision', 'prd_auto_comp', 'AUTO_COLLISION', 'Collision Damage', 'Covers repairs to your vehicle following a vehicular collision.', 'mandatory', 10000.00, 150000.00, 50000.00, 500.00, 0.0120, true),
('cov_auto_tp', 'prd_auto_comp', 'AUTO_TP_LIABILITY', 'Third-Party Bodily & Property Liability', 'Mandatory statutory protection for damages to third-party assets and bodily injury.', 'mandatory', 50000.00, 500000.00, 200000.00, 0.00, 0.0060, true),
('cov_auto_theft', 'prd_auto_comp', 'AUTO_THEFT_PERILS', 'Theft, Vandalism & Weather Perils', 'Protects against stolen vehicles, fire, hail, and flood.', 'optional', 10000.00, 150000.00, 50000.00, 250.00, 0.0040, false),
('cov_auto_roadside', 'prd_auto_comp', 'AUTO_ROADSIDE_PLUS', '24/7 Roadside Assistance & Towing', 'Flat tire, battery jump, lockout, and nationwide towing coverage.', 'optional', 500.00, 2000.00, 1000.00, 0.00, 0.0010, false),

('cov_prop_fire', 'prd_prop_comm', 'PROP_FIRE_STORM', 'Commercial Building Fire & Atmospheric Hazard', 'Covers structural restoration following fire, lightning, storm, and explosion.', 'mandatory', 50000.00, 2000000.00, 500000.00, 2500.00, 0.0050, true),
('cov_prop_bi', 'prd_prop_comm', 'PROP_BI_INTERRUPTION', 'Business Interruption & Payroll Relief', 'Replaces lost operating revenue and key payroll expenses during repairs.', 'optional', 25000.00, 500000.00, 150000.00, 1000.00, 0.0035, false)
ON CONFLICT (id) DO NOTHING;

-- Rating Rules
INSERT INTO rating_rules (id, version, product_code, parameters, status, approved_by, effective_date) VALUES
('rul_auto_v1', 'v1.0.0', 'AUTO-COMP-01', '{"base_rate": 0.025, "risk_multipliers": {"preferred": 0.85, "standard": 1.0, "substandard": 1.35, "high_risk": 1.8}, "deductible_discounts": {"250": 0.0, "500": 0.08, "1000": 0.15, "2500": 0.22}}'::jsonb, 'active', 'usr_underwriter_01', '2026-01-01 00:00:00Z'),
('rul_auto_v1_1', 'v1.1.0', 'AUTO-COMP-01', '{"base_rate": 0.023, "risk_multipliers": {"preferred": 0.82, "standard": 0.98, "substandard": 1.30, "high_risk": 1.75}, "deductible_discounts": {"250": 0.0, "500": 0.09, "1000": 0.17, "2500": 0.25}}'::jsonb, 'draft', 'usr_underwriter_01', '2026-07-01 00:00:00Z')
ON CONFLICT (id) DO NOTHING;

-- Quotes
INSERT INTO quotes (id, quote_number, user_id, agent_id, product_id, selected_coverages, total_sum_insured, deductible, calculated_premium, status, rating_engine_version, expires_at) VALUES
('qte_001', 'QTE-2026-0001', 'usr_holder_01', 'usr_agent_01', 'prd_auto_comp', '[{"code": "AUTO_COLLISION", "limit": 50000}, {"code": "AUTO_TP_LIABILITY", "limit": 200000}]'::jsonb, 50000.00, 500.00, 1250.00, 'converted', 'v1.0.0', '2026-12-31 23:59:59Z'),
('qte_002', 'QTE-2026-0002', 'usr_holder_02', 'usr_agent_01', 'prd_prop_comm', '[{"code": "PROP_FIRE_STORM", "limit": 500000}, {"code": "PROP_BI_INTERRUPTION", "limit": 150000}]'::jsonb, 500000.00, 2500.00, 4800.00, 'converted', 'v1.0.0', '2026-12-31 23:59:59Z')
ON CONFLICT (id) DO NOTHING;

-- Policies
INSERT INTO policies (id, policy_number, quote_id, policyholder_id, underwriter_id, product_id, status, start_date, end_date, total_sum_insured, annual_premium, payment_frequency, deductible, terms_version) VALUES
('pol_001', 'POL-AUTO-2026-001', 'qte_001', 'usr_holder_01', 'usr_underwriter_01', 'prd_auto_comp', 'active', '2026-01-01', '2026-12-31', 50000.00, 1250.00, 'annual', 500.00, 'v1.0.0'),
('pol_002', 'POL-PROP-2026-002', 'qte_002', 'usr_holder_02', 'usr_underwriter_01', 'prd_prop_comm', 'active', '2026-02-01', '2027-01-31', 500000.00, 4800.00, 'annual', 2500.00, 'v1.0.0'),
('pol_expired_001', 'POL-AUTO-2025-099', 'qte_001', 'usr_holder_01', 'usr_underwriter_01', 'prd_auto_comp', 'expired', '2025-01-01', '2025-12-31', 45000.00, 1100.00, 'annual', 500.00, 'v1.0.0')
ON CONFLICT (id) DO NOTHING;

-- Claims
INSERT INTO claims (id, claim_number, policy_id, claimant_id, assigned_officer_id, incident_date, reported_date, claim_type, description, claimed_amount, approved_amount, deductible_applied, payable_amount, status, rejection_reason, version) VALUES
('clm_001', 'CLM-2026-00101', 'pol_001', 'usr_holder_01', 'usr_claims_01', '2026-03-10', '2026-03-11', 'collision', 'Vehicle rear bumper struck while stopped at a pedestrian crossing.', 3200.00, 0.00, 0.00, 0.00, 'submitted', NULL, 1),
('clm_002', 'CLM-2026-00102', 'pol_002', 'usr_holder_02', 'usr_claims_01', '2026-04-05', '2026-04-06', 'water_damage', 'Overhead commercial supply pipe burst damaging flooring and inventory.', 12500.00, 10000.00, 2500.00, 7500.00, 'approved', NULL, 2),
('clm_003', 'CLM-2026-00103', 'pol_001', 'usr_holder_01', 'usr_claims_01', '2026-02-14', '2026-02-15', 'glass_damage', 'Windshield stone chip crack while driving on highway.', 850.00, 850.00, 200.00, 650.00, 'settled', NULL, 3)
ON CONFLICT (id) DO NOTHING;

-- Evidence
INSERT INTO claim_evidence (id, claim_id, uploaded_by_user_id, file_name, file_path, file_size_bytes, mime_type, file_hash, document_type, status, notes) VALUES
('evd_001', 'clm_001', 'usr_holder_01', 'police_report_incident_001.pdf', '/storage/uploads/police_report_incident_001.pdf', 345000, 'application/pdf', 'sha256_b73f8a02c81e912f', 'police_report', 'verified', 'Official precinct report attached and verified.'),
('evd_002', 'clm_001', 'usr_holder_01', 'rear_bumper_damage.jpg', '/storage/uploads/rear_bumper_damage.jpg', 1420000, 'image/jpeg', 'sha256_e198b2938af019da', 'photo', 'verified', 'Clear photos showing direct rear impact.'),
('evd_003', 'clm_002', 'usr_holder_02', 'plumbing_emergency_invoice.pdf', '/storage/uploads/plumbing_emergency_invoice.pdf', 210000, 'application/pdf', 'sha256_c203910f88a912bb', 'repair_estimate', 'verified', 'Certified licensed plumber invoice and water extraction log.')
ON CONFLICT (id) DO NOTHING;

-- Assessments
INSERT INTO claim_assessments (id, claim_id, officer_id, decision, assessment_notes, calculated_payable_amount, coverage_verification) VALUES
('asm_002', 'clm_002', 'usr_claims_01', 'approve', 'Water rupture confirmed under commercial property coverage. Deductible of $2,500 applied to verified loss of $10,000.', 7500.00, '{"coverage_active": true, "peril_covered": true, "policy_deductible": 2500}'::jsonb),
('asm_003', 'clm_003', 'usr_claims_01', 'approve', 'Glass crack verified with glass repair network. Payable $650 after glass deductible.', 650.00, '{"coverage_active": true, "peril_covered": true, "policy_deductible": 200}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Settlements (CLM-2026-00103 already settled)
INSERT INTO settlements (id, settlement_number, claim_id, processed_by_finance_id, payout_amount, payment_method, transaction_reference, status, idempotency_key, paid_at) VALUES
('stl_003', 'STL-2026-0003', 'clm_003', 'usr_finance_01', 650.00, 'direct_deposit', 'TXN-SETTLE-99210-CLM003', 'completed', 'idemp_settle_clm_003_99812', '2026-02-18 14:30:00Z')
ON CONFLICT (id) DO NOTHING;

-- Audit Logs
INSERT INTO audit_logs (id, entity_type, entity_id, action, actor_id, actor_role, old_state, new_state, ip_address, user_agent) VALUES
('aud_001', 'policy', 'pol_001', 'ISSUE_POLICY', 'usr_underwriter_01', 'underwriter', '{"status": "pending_issuance"}'::jsonb, '{"status": "active"}'::jsonb, '127.0.0.1', 'Mozilla/5.0 InsureCore Engine'),
('aud_002', 'claim', 'clm_002', 'APPROVE_CLAIM', 'usr_claims_01', 'claims_officer', '{"status": "under_review"}'::jsonb, '{"status": "approved", "payable_amount": 7500}'::jsonb, '127.0.0.1', 'Mozilla/5.0 InsureCore Officer Console'),
('aud_003', 'settlement', 'stl_003', 'EXECUTE_PAYOUT', 'usr_finance_01', 'finance_officer', '{"status": "processing"}'::jsonb, '{"status": "completed", "payout_amount": 650}'::jsonb, '127.0.0.1', 'Mozilla/5.0 InsureCore Settlement Hub')
ON CONFLICT (id) DO NOTHING;
