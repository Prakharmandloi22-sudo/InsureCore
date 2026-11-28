from decimal import Decimal, ROUND_HALF_UP
from datetime import date
from typing import Tuple, Dict, Any, List
from app.models.schemas import (
    PremiumCalculationRequest, PremiumCalculationResponse,
    EligibilityCheckRequest, EligibilityCheckResponse,
    ClaimAdjudicationRequest, ClaimAdjudicationResponse,
    RiskTier
)

TWO_PLACES = Decimal("0.01")

def quantize_money(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

# Rating parameters for v1.0.0
RULES_V1_0 = {
    "base_rate": {
        "auto": Decimal("0.0250"),
        "property": Decimal("0.0095"),
        "life": Decimal("0.0035"),
        "health": Decimal("0.0160"),
    },
    "risk_multipliers": {
        RiskTier.PREFERRED: Decimal("0.85"),
        RiskTier.STANDARD: Decimal("1.00"),
        RiskTier.SUBSTANDARD: Decimal("1.35"),
        RiskTier.HIGH_RISK: Decimal("1.80"),
    },
    "deductible_discounts": [
        (Decimal("2500"), Decimal("0.22")),
        (Decimal("1000"), Decimal("0.15")),
        (Decimal("500"), Decimal("0.08")),
        (Decimal("250"), Decimal("0.00")),
    ]
}

# Rating parameters for v1.1.0 (Refined Actuarial Tables with enhanced safety credits)
RULES_V1_1 = {
    "base_rate": {
        "auto": Decimal("0.0230"),
        "property": Decimal("0.0090"),
        "life": Decimal("0.0032"),
        "health": Decimal("0.0150"),
    },
    "risk_multipliers": {
        RiskTier.PREFERRED: Decimal("0.80"),
        RiskTier.STANDARD: Decimal("0.98"),
        RiskTier.SUBSTANDARD: Decimal("1.30"),
        RiskTier.HIGH_RISK: Decimal("1.75"),
    },
    "deductible_discounts": [
        (Decimal("2500"), Decimal("0.25")),
        (Decimal("1000"), Decimal("0.18")),
        (Decimal("500"), Decimal("0.10")),
        (Decimal("250"), Decimal("0.02")),
    ]
}

def get_age_factor(category: str, age: int, version: str) -> Decimal:
    if category == "life":
        if age < 30:
            return Decimal("0.75")
        elif age < 45:
            return Decimal("1.00")
        elif age < 60:
            return Decimal("1.65")
        else:
            return Decimal("2.40")
    elif category == "auto":
        if age < 25:
            return Decimal("1.40") if version == "v1.0.0" else Decimal("1.35")
        elif age > 65:
            return Decimal("1.15")
        return Decimal("1.00")
    elif category == "health":
        if age < 30:
            return Decimal("0.85")
        elif age < 50:
            return Decimal("1.10")
        else:
            return Decimal("1.60")
    return Decimal("1.00")

def calculate_premium(req: PremiumCalculationRequest) -> PremiumCalculationResponse:
    rules = RULES_V1_1 if req.rules_version == "v1.1.0" else RULES_V1_0
    cat_key = req.product_category.value
    base_rate = rules["base_rate"].get(cat_key, Decimal("0.0150"))
    risk_mult = rules["risk_multipliers"].get(req.risk_tier, Decimal("1.00"))
    age_factor = get_age_factor(cat_key, req.applicant_age, req.rules_version)

    # Base amount
    base_calculated = req.sum_insured * base_rate

    # Deductible discount lookup
    deductible_discount_rate = Decimal("0.00")
    for threshold, discount in rules["deductible_discounts"]:
        if req.deductible >= threshold:
            deductible_discount_rate = discount
            break

    # Net primary premium
    primary_premium = base_calculated * risk_mult * age_factor * (Decimal("1.00") - deductible_discount_rate)

    # Coverage add-ons
    addon_total = Decimal("0.00")
    for cov in req.selected_coverages:
        # standard 0.8% load on addon limits
        addon_charge = cov.limit * Decimal("0.0080")
        addon_total += addon_charge

    total_annual = quantize_money(primary_premium + addon_total)
    monthly_installment = quantize_money(total_annual / Decimal("12.00"))

    breakdown = {
        "base_rate_used": str(base_rate),
        "risk_multiplier": str(risk_mult),
        "age_factor": str(age_factor),
        "deductible_discount_rate": str(deductible_discount_rate),
        "primary_premium": str(quantize_money(primary_premium)),
        "addon_total": str(quantize_money(addon_total)),
        "annual_premium": str(total_annual),
        "monthly_installment": str(monthly_installment)
    }

    return PremiumCalculationResponse(
        product_code=req.product_code,
        rules_version=req.rules_version,
        base_premium=quantize_money(base_calculated),
        risk_multiplier=risk_mult,
        age_factor=age_factor,
        deductible_discount=quantize_money(base_calculated * deductible_discount_rate),
        coverage_addon_total=quantize_money(addon_total),
        annual_premium=total_annual,
        monthly_installment=monthly_installment,
        breakdown=breakdown
    )

def evaluate_eligibility(req: EligibilityCheckRequest) -> EligibilityCheckResponse:
    reasons: List[str] = []
    
    # 1. Policy status check
    policy_active = req.policy_status.lower() == "active"
    if not policy_active:
        reasons.append(f"Policy status is '{req.policy_status}', must be 'active'.")

    # 2. Date window check
    date_valid = req.policy_start_date <= req.incident_date <= req.policy_end_date
    if not date_valid:
        if req.incident_date < req.policy_start_date:
            reasons.append(f"Incident occurred on {req.incident_date}, prior to policy inception on {req.policy_start_date}.")
        else:
            reasons.append(f"Incident occurred on {req.incident_date}, after policy expiration on {req.policy_end_date}.")

    # 3. Waiting period check
    days_since_start = (req.incident_date - req.policy_start_date).days
    waiting_period_satisfied = days_since_start >= req.waiting_period_days
    if not waiting_period_satisfied:
        reasons.append(f"Incident occurred within waiting period ({days_since_start} days < {req.waiting_period_days} days).")

    # 4. Covered peril check & exclusion check
    peril_normalized = req.claim_type.lower().strip()
    is_covered = any(p.lower().strip() == peril_normalized for p in req.covered_perils)
    is_excluded = any(e.lower().strip() == peril_normalized for e in req.exclusions)

    peril_covered = is_covered and not is_excluded
    if not is_covered:
        reasons.append(f"Peril '{req.claim_type}' is not listed under covered perils.")
    if is_excluded:
        reasons.append(f"Peril '{req.claim_type}' is explicitly excluded under policy schedule.")

    is_eligible = policy_active and date_valid and waiting_period_satisfied and peril_covered

    return EligibilityCheckResponse(
        is_eligible=is_eligible,
        reasons=reasons,
        date_valid=date_valid,
        peril_covered=peril_covered,
        policy_active=policy_active,
        waiting_period_satisfied=waiting_period_satisfied
    )

def adjudicate_claim_payout(req: ClaimAdjudicationRequest) -> ClaimAdjudicationResponse:
    # 1. Cap claimed amount to policy limit
    applicable_limit = min(req.claimed_amount, req.policy_limit)
    
    # 2. Subtract deductible
    after_deductible = max(Decimal("0.00"), applicable_limit - req.deductible)
    
    # 3. Apply coinsurance rate
    payable = quantize_money(after_deductible * req.coinsurance_rate)
    
    # 4. Excess uncovered
    excess = quantize_money(req.claimed_amount - payable)

    return ClaimAdjudicationResponse(
        claimed_amount=quantize_money(req.claimed_amount),
        applicable_limit=quantize_money(applicable_limit),
        deductible_subtracted=quantize_money(req.deductible),
        calculated_payable=payable,
        excess_uncovered=excess,
        adjudication_rules_version=req.rules_version
    )
