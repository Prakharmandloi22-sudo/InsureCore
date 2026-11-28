### Description of Changes
<!-- Provide a concise summary of the changes introduced in this PR. -->

### Assessment / Requirement Traceability
- [ ] Assessment 01: Insurance frontend
- [ ] Assessment 02: Insurance backend APIs
- [ ] Assessment 03: Insurance database & migrations
- [ ] Assessment 04: Insurance access security (RBAC / record-level checks)
- [ ] Assessment 05: Python premium & eligibility engine (Decimal math)
- [ ] Assessment 06: FastAPI claims analytics
- [ ] Assessment 07: Claims workflow engine
- [ ] Assessment 08: External integrations & sandbox webhooks
- [ ] Assessment 09: Docker stack & health checks
- [ ] Assessment 10: Git change governance
- [ ] Assessment 11: CI/CD automation
- [ ] Assessment 12: Claims & policy boundary testing
- [ ] Assessment 13: OpenAPI & Postman documentation
- [ ] Assessment 14: Deployment & recovery drills
- [ ] Assessment 15: Incident simulation drills

### Domain Rule & Constraint Checklist
- [ ] **Capstone Guarantee**: Verified that no claim can be approved or settled twice.
- [ ] **Deterministic Math**: Calculations use Decimal precision with zero floating-point drift.
- [ ] **State Machine**: Transitions are strictly validated (`submitted` -> `under_review` -> `approved`/`rejected` -> `settled`).
- [ ] **Idempotency**: Payout endpoints require and validate `Idempotency-Key`.
- [ ] **Immutable Audit**: State changes emit structured immutable audit logs.
- [ ] **Zero Secret Leakage**: No credentials, private keys, or API tokens committed.

### Automated Test Verification
- Python Pytest Suite: `17 passed`
- Backend Vitest Suite: `29 passed`
- Frontend Build: `0 errors`
