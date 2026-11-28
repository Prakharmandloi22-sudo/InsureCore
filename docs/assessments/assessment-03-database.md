# Assessment 03 - Insurance Database Schema & Integrity

## Objective
Model insurance products, coverage, policies, premiums, insured parties, claims, documents, decisions, payments, and immutable audit history in PostgreSQL with strict constraints and indexes.

## Implementation Details
- **Schema DDL**: `backend/src/database/schema.sql`.
- **Integrity Constraints**:
  - `settlements.claim_id UNIQUE`: Strictly guarantees a claim can NEVER be paid twice!
  - `settlements.idempotency_key UNIQUE`: Prevents duplicate payment gateway submissions.
  - `policies.check_policy_dates`: `expiry_date >= effective_date`.
  - `policies.check_aggregate_limit`: `aggregate_payouts <= coverage_limit`.
- **Indexes**: Indexed foreign keys, status columns, idempotency keys, and audit entity lookups.
- **Seed Data**: 7 realistic synthetic personas, 4 multi-peril products, active quotes, issued policies, active claims, verified evidence, settlements, and audit logs.

## Automated Verification & Evidence
- Migration and seed scripts verified: `npm run seed` runs with 0 errors.
