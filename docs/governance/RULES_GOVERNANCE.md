# Rating & Eligibility Rules Governance Policy

## 1. Overview & Regulatory Rationale
In insurance technology platforms, unreviewed or untracked changes to actuarial rating formulas, risk tier multipliers, deductible discount schedules, or date eligibility rules directly impact underwriting solvency, policy pricing equity, and statutory compliance.

Under **Assessment 10 (Git Change Governance)**, InsureCore enforces strict separation of concerns, peer review mandates, version pinning, and cryptographic traceability for all business rating rules.

## 2. Protected Branch Policy
1. **Branch Protection on `main` and `release/*`**:
   - Direct `git push` to `main` is strictly prohibited.
   - All changes must arrive via a Pull Request linked to an approved GitHub Issue.
   - Minimum of 2 approving reviews required:
     - 1 Code Owner / Technical Lead review.
     - 1 Lead Underwriter / Actuarial Officer review.
   - Required status checks must pass before merging:
     - `Python Rating Engine & Analytics (pytest & Decimal Math)`
     - `Node.js Express REST API & Security (Vitest / Supertest)`
     - `Next.js Frontend Compilation & Typechecks`
     - `Docker Containerization & Security Scans`

## 3. Semantic Rule Versioning Standards
All rating engines maintain immutable versioning:
- **Patch (`v1.0.1`)**: Non-financial typo or description update in schedule.
- **Minor (`v1.1.0`)**: Refined actuarial adjustments (e.g. updated safety discount bands, improved young driver factor) where existing in-force policies remain on grandfathered `v1.0.0` terms until explicit policy renewal.
- **Major (`v2.0.0`)**: Restructuring of product coverage terms, introducing new mandatory deductibles or exclusions.

## 4. Migration & Schema Governance
1. Database schema changes require numbered, idempotent SQL files in `backend/src/database/migrations/`.
2. Destructive operations (`DROP COLUMN`, `TRUNCATE`, constraint dropping) are prohibited in standard migrations without a documented 2-phase migration strategy (expand-contract pattern).
3. Every migration must include verification queries and rollback statements.

## 5. Audit Trail & Traceability
Every rating decision records the exact `rating_engine_version` applied in the database quote and policy record (`terms_version`), creating an unbroken chain of custody for financial audits.
