# Assessment 01 - Insurance Frontend Portal

## Objective
Build a typed, responsive React/Next.js App Router frontend supporting all 6 user roles: Policyholder, Insurance Agent, Underwriter, Claims Officer, Finance Officer, and Administrator.

## Implementation Details
- **Framework**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS.
- **Portals Implemented**:
  1. **Policyholder Portal**: View active policies, deductibles, coverage limits, interactive quote calculator, claim submission wizard, and evidence uploader.
  2. **Agent Portal**: Client quote generation, risk tier customization, and policy conversion.
  3. **Underwriter Portal**: Risk rating version audit, endorsement review, and policy issuance approvals.
  4. **Claims Officer Portal**: Adjudication workspace, damage inspection notes, deductible deduction calculation, approval/rejection.
  5. **Finance Officer Portal**: Settlement queue, one-click payout execution with live double-payment prevention badge and transaction references.
  6. **Administrator Portal**: KPI dashboard, loss ratio gauges, claim turnaround percentiles, and immutable audit ledger explorer.
- **Persona Switcher**: Live dropdown simulator allowing evaluators to switch between all 6 roles with a single click.

## Automated Verification & Evidence
- Next.js build compilation passed (`next build`, 0 errors).
- Responsive layouts tested across desktop and mobile breakpoints.
