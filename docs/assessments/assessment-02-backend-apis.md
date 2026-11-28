# Assessment 02 - Insurance Backend APIs

## Objective
Implement secure RESTful APIs covering quotes, policy issuance, renewals, endorsements, claims, evidence, assessments, appeals, and settlements.

## Implementation Details
- **Architecture**: Modular Node.js / Express REST API with TypeScript.
- **Endpoints**:
  - `/api/auth/login`, `/api/auth/me`, `/api/auth/personas`: JWT authentication and demo persona switcher.
  - `/api/products`: Active product catalog and coverage bands.
  - `/api/quotes`: Quote calculation and conversion into active policies.
  - `/api/policies`: Policy lifecycle, endorsements (endorsement approvals), and renewal offers.
  - `/api/claims`: Submission, completeness checks, officer assignment, assessment, approval, rejection, and appeals.
  - `/api/settlements`: Payout authorization, idempotency replay, and external sandbox webhook receiver.
  - `/api/analytics`: Volume aggregations, turnaround percentiles, and loss ratios.
  - `/api/audit`: Immutable append-only audit trail search and filtering.

## Automated Verification & Evidence
- Vitest suite: `tests/policy_and_quotes.test.ts` (5 tests passing).
- Supertest end-to-end API verification of all endpoints with structured error handling.
