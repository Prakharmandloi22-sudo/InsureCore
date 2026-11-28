name: Rating & Eligibility Rule Change Request
description: Propose an update or revision to actuarial rating tables or eligibility parameters
title: "[RULE CHANGE]: <Product Code> - <Version>"
labels: ["governance", "actuarial-review", "rules-engine"]
body:
  - type: markdown
    attributes:
      value: |
        ### Rating & Eligibility Governance Policy
        Under InsureCore Governance Policy (Assessment 10), all changes to rating factors, base rates, deductible discounts, and eligibility constraints require formal actuarial review, backward-compatibility testing, and semantic version bumps (e.g. `v1.0.0` to `v1.1.0`).

  - type: input
    id: product_code
    attributes:
      label: Product Code
      description: Enter affected insurance product (e.g., AUTO-COMP-01, PROP-COMM-01)
    validations:
      required: true

  - type: dropdown
    id: rule_version
    attributes:
      label: Target Rule Version
      options:
        - v1.0.0
        - v1.1.0
        - v2.0.0 (Breaking / Re-underwriting)
    validations:
      required: true

  - type: textarea
    id: parameter_diff
    attributes:
      label: Parameter Changes & Justification
      description: Detail proposed changes to base rate, risk tier multipliers, age factors, or deductible discount rates.
    validations:
      required: true

  - type: checkboxes
    id: governance_checks
    attributes:
      label: Actuarial Review & Quality Gates
      options:
        - label: Benchmark test passes with >1,000 ops/sec and 0 Decimal drift.
          required: true
        - label: Regression test suite executed comparing old vs new version output.
          required: true
        - label: Two-person review sign-off obtained (Lead Underwriter + Actuary).
          required: true
