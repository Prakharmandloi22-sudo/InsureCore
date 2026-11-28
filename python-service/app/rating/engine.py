from decimal import Decimal
from datetime import date
from typing import List
from app.models import (
    RatingRequest,
    RatingResponse,
    PremiumBreakdownItem,
    DateEligibilityRequest,
    DateEligibilityResponse,
    ClaimCalculationRequest,
    ClaimCalculationResponse,
)
from app.rating.rules import (
    quantize_currency,
    BASE_RATES,
    COVERAGE_UNIT_RATES,
    DEDUCTIBLE_DISCOUNT_PERCENTAGES,
    DISCOUNT_CODES,
)

class RatingEngine:
    @staticmethod
    def calculate_premium(req: RatingRequest) -> RatingResponse:
        version = req.rule_version
        product = req.product_type

        base_rate = BASE_RATES[version][product]
        unit_rate = COVERAGE_UNIT_RATES[version][product]

        # 1. Base rate + Coverage volume addition
        coverage_charge = quantize_currency(req.coverage_limit * unit_rate)
        subtotal_base = base_rate + coverage_charge

        breakdown: List[PremiumBreakdownItem] = [
            PremiumBreakdownItem(
                description=f"Base Product Rate ({version.value})",
                factor=Decimal("1.00"),
                amount=base_rate,
            ),
            PremiumBreakdownItem(
                description=f"Coverage Volume Charge (${req.coverage_limit:,.2f})",
                factor=unit_rate,
                amount=coverage_charge,
            ),
        ]

        # 2. Risk Score Multiplier (e.g., location, vehicle class, property age)
        risk_adjusted = quantize_currency(subtotal_base * req.risk_score)
        risk_adjustment_diff = risk_adjusted - subtotal_base
        breakdown.append(
            PremiumBreakdownItem(
                description="Risk Profile Assessment Factor",
                factor=req.risk_score,
                amount=risk_adjustment_diff,
            )
        )

        # 3. Age Demographic Factor
        age_factor = Decimal("1.00")
        if req.insured_age < 25:
            age_factor = Decimal("1.25")
        elif req.insured_age > 65:
            age_factor = Decimal("1.18")
        elif 30 <= req.insured_age <= 55:
            age_factor = Decimal("0.95")

        age_adjusted = quantize_currency(risk_adjusted * age_factor)
        age_diff = age_adjusted - risk_adjusted
        if age_diff != Decimal("0.00"):
            breakdown.append(
                PremiumBreakdownItem(
                    description=f"Age Band Adjustment (Age: {req.insured_age})",
                    factor=age_factor,
                    amount=age_diff,
                )
            )

        # 4. Deductible Discount Credit
        deductible_val = int(req.deductible)
        # Find highest discount threshold matched
        discount_pct = Decimal("0.00")
        for threshold_str, pct in sorted(
            DEDUCTIBLE_DISCOUNT_PERCENTAGES.items(), key=lambda x: int(x[0]), reverse=True
        ):
            if deductible_val >= int(threshold_str):
                discount_pct = pct
                break

        deductible_credit = quantize_currency(age_adjusted * discount_pct)
        running_premium = age_adjusted - deductible_credit
        if deductible_credit > Decimal("0.00"):
            breakdown.append(
                PremiumBreakdownItem(
                    description=f"Deductible Credit (${req.deductible:,.2f})",
                    factor=-discount_pct,
                    amount=-deductible_credit,
                )
            )

        # 5. Prior Claims Surcharge (e.g. 15% per prior claim)
        surcharge_rate = Decimal("0.15") * Decimal(str(req.prior_claims_count))
        claims_surcharge = quantize_currency(running_premium * surcharge_rate)
        running_premium += claims_surcharge
        if claims_surcharge > Decimal("0.00"):
            breakdown.append(
                PremiumBreakdownItem(
                    description=f"Prior Claims Surcharge ({req.prior_claims_count} prior claims)",
                    factor=surcharge_rate,
                    amount=claims_surcharge,
                )
            )

        # 6. Commercial Discounts (Multi-policy, clean record, safety)
        applied_discounts_total = Decimal("0.00")
        for d in req.discounts:
            code = d.upper().strip()
            if code in DISCOUNT_CODES:
                discount_rate = DISCOUNT_CODES[code]
                discount_amount = quantize_currency(running_premium * discount_rate)
                applied_discounts_total += discount_amount
                breakdown.append(
                    PremiumBreakdownItem(
                        description=f"Applied Discount: {code}",
                        factor=-discount_rate,
                        amount=-discount_amount,
                    )
                )

        total_annual = max(quantize_currency(running_premium - applied_discounts_total), Decimal("100.00"))

        # Term calculation (months / 12)
        term_factor = Decimal(str(req.policy_term_months)) / Decimal("12")
        term_premium = quantize_currency(total_annual * term_factor)
        monthly_installment = quantize_currency(term_premium / Decimal(str(req.policy_term_months)))

        return RatingResponse(
            rule_version=version,
            product_type=product,
            annual_base_premium=subtotal_base,
            risk_adjusted_premium=age_adjusted,
            deductible_discount=deductible_credit,
            prior_claims_surcharge=claims_surcharge,
            applied_discounts_total=applied_discounts_total,
            total_annual_premium=total_annual,
            term_premium=term_premium,
            monthly_installment=monthly_installment,
            breakdown=breakdown,
        )

    @staticmethod
    def check_date_eligibility(req: DateEligibilityRequest) -> DateEligibilityResponse:
        # Check cancellation
        if req.cancellation_date and req.incident_date > req.cancellation_date:
            return DateEligibilityResponse(
                is_eligible=False,
                status="INELIGIBLE_CANCELLED",
                reason=f"Incident occurred on {req.incident_date}, after policy cancellation date {req.cancellation_date}.",
                incident_date=req.incident_date,
                policy_effective_date=req.policy_effective_date,
                policy_expiry_date=req.policy_expiry_date,
                days_from_effective=(req.incident_date - req.policy_effective_date).days,
                is_within_grace_period=False,
            )

        # Incident before effective date
        if req.incident_date < req.policy_effective_date:
            return DateEligibilityResponse(
                is_eligible=False,
                status="INELIGIBLE_PRE_EFFECTIVE",
                reason=f"Incident date {req.incident_date} is before the policy effective date {req.policy_effective_date}.",
                incident_date=req.incident_date,
                policy_effective_date=req.policy_effective_date,
                policy_expiry_date=req.policy_expiry_date,
                days_from_effective=(req.incident_date - req.policy_effective_date).days,
                is_within_grace_period=False,
            )

        # Incident after expiry date
        if req.incident_date > req.policy_expiry_date:
            days_expired = (req.incident_date - req.policy_expiry_date).days
            within_grace = days_expired <= req.grace_period_days
            if within_grace:
                return DateEligibilityResponse(
                    is_eligible=True,
                    status="ELIGIBLE_GRACE_PERIOD",
                    reason=f"Incident occurred within the {req.grace_period_days}-day grace period ({days_expired} days after expiry). Renewal or premium arrears check required.",
                    incident_date=req.incident_date,
                    policy_effective_date=req.policy_effective_date,
                    policy_expiry_date=req.policy_expiry_date,
                    days_from_effective=(req.incident_date - req.policy_effective_date).days,
                    is_within_grace_period=True,
                )
            else:
                return DateEligibilityResponse(
                    is_eligible=False,
                    status="INELIGIBLE_EXPIRED",
                    reason=f"Incident date {req.incident_date} is {days_expired} days after policy expiration ({req.policy_expiry_date}), exceeding the {req.grace_period_days}-day grace period.",
                    incident_date=req.incident_date,
                    policy_effective_date=req.policy_effective_date,
                    policy_expiry_date=req.policy_expiry_date,
                    days_from_effective=(req.incident_date - req.policy_effective_date).days,
                    is_within_grace_period=False,
                )

        # Standard in-force coverage
        return DateEligibilityResponse(
            is_eligible=True,
            status="ELIGIBLE_IN_FORCE",
            reason=f"Incident date {req.incident_date} falls squarely within the active policy term ({req.policy_effective_date} to {req.policy_expiry_date}).",
            incident_date=req.incident_date,
            policy_effective_date=req.policy_effective_date,
            policy_expiry_date=req.policy_expiry_date,
            days_from_effective=(req.incident_date - req.policy_effective_date).days,
            is_within_grace_period=False,
        )

    @staticmethod
    def calculate_claim_payout(req: ClaimCalculationRequest) -> ClaimCalculationResponse:
        notes: List[str] = []

        if req.is_excluded_event:
            return ClaimCalculationResponse(
                claimed_amount=req.claimed_amount,
                covered_loss_base=Decimal("0.00"),
                applicable_deductible=Decimal("0.00"),
                insurer_share_after_deductible=Decimal("0.00"),
                remaining_coverage_limit=req.coverage_limit - req.already_paid_to_date,
                recommended_payout=Decimal("0.00"),
                capped_by_limit=False,
                status="EXCLUDED_LOSS",
                notes=[f"Claim denied due to policy exclusion: {req.exclusion_reason or 'Explicit policy exclusion clause'}."],
            )

        remaining_limit = max(Decimal("0.00"), req.coverage_limit - req.already_paid_to_date)
        if remaining_limit <= Decimal("0.00"):
            return ClaimCalculationResponse(
                claimed_amount=req.claimed_amount,
                covered_loss_base=Decimal("0.00"),
                applicable_deductible=Decimal("0.00"),
                insurer_share_after_deductible=Decimal("0.00"),
                remaining_coverage_limit=Decimal("0.00"),
                recommended_payout=Decimal("0.00"),
                capped_by_limit=True,
                status="LIMIT_EXHAUSTED",
                notes=["Total aggregate coverage limit already exhausted by previous claim settlements."],
            )

        # Apply deductible first against the loss
        loss_after_deductible = max(Decimal("0.00"), req.claimed_amount - req.deductible)
        if loss_after_deductible == Decimal("0.00"):
            return ClaimCalculationResponse(
                claimed_amount=req.claimed_amount,
                covered_loss_base=req.claimed_amount,
                applicable_deductible=req.deductible,
                insurer_share_after_deductible=Decimal("0.00"),
                remaining_coverage_limit=remaining_limit,
                recommended_payout=Decimal("0.00"),
                capped_by_limit=False,
                status="BELOW_DEDUCTIBLE",
                notes=[f"Claimed amount ${req.claimed_amount:,.2f} is below or equal to the deductible of ${req.deductible:,.2f}."],
            )

        # Apply coinsurance
        insurer_share = quantize_currency(loss_after_deductible * req.coinsurance_percentage)

        # Cap by remaining aggregate limit
        capped = False
        payout = insurer_share
        if insurer_share > remaining_limit:
            payout = remaining_limit
            capped = True
            notes.append(f"Payout capped at remaining policy coverage limit of ${remaining_limit:,.2f}.")

        notes.append(f"Approved payout calculation: (${req.claimed_amount:,.2f} loss - ${req.deductible:,.2f} deductible) * {req.coinsurance_percentage * 100}% coinsurance = ${payout:,.2f}.")

        return ClaimCalculationResponse(
            claimed_amount=req.claimed_amount,
            covered_loss_base=req.claimed_amount,
            applicable_deductible=req.deductible,
            insurer_share_after_deductible=insurer_share,
            remaining_coverage_limit=remaining_limit - payout,
            recommended_payout=payout,
            capped_by_limit=capped,
            status="APPROVED_CALCULATED",
            notes=notes,
        )
