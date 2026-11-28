# Production Incident Simulation & Post-Mortem Runbook
**Assessment 15: Insurance Incident Investigation & Failure-Path Drills**

This document records the 5 production-style incident investigations conducted on the InsureCore platform, detailing symptom observation, root cause analysis, automated reproduction tests, applied architectural fixes, and recurrence prevention safeguards.

---

### Incident Drill 1: Duplicate Settlement Payout Attempt
- **Severity**: Critical (P0 - Financial Solvency & Double Payout Hazard)
- **Symptom**: Under network retries or concurrent finance officer clicks, identical claims could potentially receive duplicate wire or card disbursements.
- **Root Cause**: Lack of distributed transactional locking and missing uniqueness constraints on `settlements.claim_id`.
- **Reproduction Test**: `tests/incidents.test.ts` (Incident Drill 1) & `tests/settlement_and_idempotency.test.ts`.
- **Architectural Fix**:
  1. Implemented row-level mutex lock (`db.acquireClaimLock(claimId)` / `SELECT ... FOR UPDATE`) held during entire payment execution.
  2. Enforced database-level UNIQUE constraint on `settlements(claim_id)`.
  3. Enforced mandatory `Idempotency-Key` header with in-flight request deduplication (returning `409 CONCURRENT_REQUEST` on overlapping calls and cached responses on identical replays).
- **Recurrence Prevention**: Any settlement attempt on a claim whose status is already `'settled'` throws an explicit `CLAIM_ALREADY_SETTLED` error with code 400.

---

### Incident Drill 2: Actuarial Rule Version Drift & Inaccurate Premium
- **Severity**: High (P1 - Underwriting Loss & Regulatory Compliance)
- **Symptom**: Quotes generated during rating table revision migrations experienced subtle floating-point drift and rate multiplier mismatches.
- **Root Cause**: Use of binary floating-point numbers (`float`) in JavaScript/Python engines led to IEEE-754 precision errors (e.g. `$1,250.0000000000002`).
- **Reproduction Test**: `python-service/tests/test_premium_engine.py` & `python-service/tests/test_rating.py`.
- **Architectural Fix**:
  1. Replaced all actuarial calculations with Python `Decimal` fixed-point arithmetic (`ROUND_HALF_UP`).
  2. Introduced explicit, immutable rule versioning (`v1_2024`, `v2_2025`).
  3. Every quote and policy explicitly stores its `rating_engine_version` / `terms_version`.
- **Recurrence Prevention**: Automated performance benchmark in CI (`test_benchmark.py`) verifying >1,000 ops/sec and 0.00 Decimal drift.

---

### Incident Drill 3: Missing Supporting Evidence on Claim Adjudication
- **Severity**: High (P1 - Fraudulent Claim Approval Risk)
- **Symptom**: Claims officers could inadvertently transition claims directly from `submitted` to `approved` without verified supporting evidence.
- **Root Cause**: State machine transition rules permitted bypass of evidence verification and assessment stages.
- **Reproduction Test**: `tests/incidents.test.ts` (Incident Drill 3).
- **Architectural Fix**:
  1. Updated `ClaimsService.approveClaim` to enforce strict state machine guards: approving a freshly submitted claim requires verified supporting evidence in `claim_evidence` and recorded assessment notes.
  2. Premature approval attempts throw `400 INVALID_CLAIM_STATE`.
- **Recurrence Prevention**: The Next.js Claims Officer Portal disables the "Approve" button until assessment metrics and deductible calculations are completed.

---

### Incident Drill 4: Unauthorized Document Access Isolation (RBAC & Tenant Isolation)
- **Severity**: Critical (P0 - Privacy & Record Confidentiality Breach)
- **Symptom**: A policyholder could enumerate and inspect police reports and claim evidence belonging to other customers by guessing URL parameters.
- **Root Cause**: Missing record-level ownership checks inside controllers.
- **Reproduction Test**: `tests/incidents.test.ts` (Incident Drill 2) & `tests/auth.test.ts`.
- **Architectural Fix**:
  1. Implemented record-level authorization middleware (`authorizeClaimAccess` and `authorizePolicyAccess`).
  2. Queries are automatically filtered by `claimant_id = req.user.id` when the caller's role is `policyholder`.
  3. File access tokens use signed HMAC tokens with 15-minute TTLs.
- **Recurrence Prevention**: Policyholders attempting unauthorized access receive `403 RECORD_ACCESS_DENIED`.

---

### Incident Drill 5: Failed Claim Workflow Recovery & Idempotent State Transitions
- **Severity**: Medium (P2 - Workflow Inconsistency)
- **Symptom**: Network disconnection during claim rejection or appeal left claims in ambiguous states.
- **Root Cause**: Non-atomic multi-table updates across claims and audit logs.
- **Reproduction Test**: `tests/claims_workflow.test.ts`.
- **Architectural Fix**:
  1. All status updates, appeal records, and audit events execute within atomic transactions.
  2. Claims track an explicit integer `version` column for optimistic concurrency control (`OCC`).
- **Recurrence Prevention**: If a version conflict occurs, the transaction aborts and prompts safe operational retry.
