# Assessment 04 - Insurance Access Security & RBAC

## Objective
Implement role-based and record-level access control, secure document permissions, sensitive credential masking, and traceable approval actions.

## Implementation Details
- **JWT Authentication**: Secure Bearer token verification with 8-hour access token and 7-day refresh tokens.
- **RBAC Matrix**:
  - Policyholders can only view their own quotes, policies, and claims.
  - Agents can onboard applicants and view associated quotes.
  - Underwriters evaluate risks and approve policy endorsements.
  - Claims Officers assess and approve claims, but CANNOT disburse financial payouts.
  - Finance Officers disburse settlements, but CANNOT adjudicate coverage.
  - Administrators monitor system health and audit logs.
- **Credential Protection**: Passwords hashed with bcrypt; `password_hash` strictly stripped from all API outputs.

## Automated Verification & Evidence
- Vitest suite: `tests/auth.test.ts` (7 tests passing).
- 401 Unauthorized and 403 Forbidden boundary conditions strictly verified.
