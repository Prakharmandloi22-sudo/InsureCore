import pytest
from decimal import Decimal
from datetime import date
from pydantic import ValidationError
from app.models import (
    RatingRequest,
    ProductType,
    RuleVersion,
    DateEligibilityRequest,
    ClaimCalculationRequest,
)
from app.rating.engine import RatingEngine

def test_rating_success_path_auto():
    req = RatingRequest(
        rule_version=RuleVersion.V2_2025,
        product_type=ProductType.AUTO_COMPREHENSIVE,
        insured_age=35,
        coverage_limit=Decimal("100000.00"),
        deductible=Decimal("1000.00"),
        risk_score=Decimal("1.00"),
        prior_claims_count=0,
        policy_term_months=12,
        discounts=["GOOD_DRIVER"],
    )
    res = RatingEngine.calculate_premium(req)

    assert res.rule_version == RuleVersion.V2_2025
    assert res.total_annual_premium > Decimal("0.00")
    assert res.monthly_installment * Decimal("12") >= res.term_premium - Decimal("1.00")
    assert len(res.breakdown) >= 4
    # Ensure precision is exact Decimal
    assert isinstance(res.total_annual_premium, Decimal)

def test_rating_rule_version_difference():
    req_v1 = RatingRequest(
        rule_version=RuleVersion.V1_2024,
        product_type=ProductType.PROPERTY_HOMEOWNERS,
        insured_age=40,
        coverage_limit=Decimal("300000.00"),
        deductible=Decimal("1000.00"),
    )
    req_v2 = RatingRequest(
        rule_version=RuleVersion.V2_2025,
        product_type=ProductType.PROPERTY_HOMEOWNERS,
        insured_age=40,
        coverage_limit=Decimal("300000.00"),
        deductible=Decimal("1000.00"),
    )
    res_v1 = RatingEngine.calculate_premium(req_v1)
    res_v2 = RatingEngine.calculate_premium(req_v2)

    # V1 and V2 have different base and coverage rates
    assert res_v1.total_annual_premium != res_v2.total_annual_premium

def test_rating_boundary_and_validation():
    # Age under 18 should fail pydantic validation
    with pytest.raises(ValidationError):
        RatingRequest(
            product_type=ProductType.AUTO_COMPREHENSIVE,
            insured_age=16,
            coverage_limit=Decimal("50000.00"),
            deductible=Decimal("500.00"),
        )

    # Negative deductible should fail
    with pytest.raises(ValidationError):
        RatingRequest(
            product_type=ProductType.AUTO_COMPREHENSIVE,
            insured_age=30,
            coverage_limit=Decimal("50000.00"),
            deductible=Decimal("-500.00"),
        )

def test_date_eligibility_active():
    req = DateEligibilityRequest(
        policy_effective_date=date(2025, 1, 1),
        policy_expiry_date=date(2026, 1, 1),
        incident_date=date(2025, 6, 15),
    )
    res = RatingEngine.check_date_eligibility(req)
    assert res.is_eligible is True
    assert res.status == "ELIGIBLE_IN_FORCE"

def test_date_eligibility_pre_effective():
    req = DateEligibilityRequest(
        policy_effective_date=date(2025, 1, 1),
        policy_expiry_date=date(2026, 1, 1),
        incident_date=date(2024, 12, 31),
    )
    res = RatingEngine.check_date_eligibility(req)
    assert res.is_eligible is False
    assert res.status == "INELIGIBLE_PRE_EFFECTIVE"

def test_date_eligibility_grace_period():
    req = DateEligibilityRequest(
        policy_effective_date=date(2024, 1, 1),
        policy_expiry_date=date(2025, 1, 1),
        incident_date=date(2025, 1, 10),
        grace_period_days=30,
    )
    res = RatingEngine.check_date_eligibility(req)
    assert res.is_eligible is True
    assert res.status == "ELIGIBLE_GRACE_PERIOD"
    assert res.is_within_grace_period is True

def test_date_eligibility_cancelled():
    req = DateEligibilityRequest(
        policy_effective_date=date(2025, 1, 1),
        policy_expiry_date=date(2026, 1, 1),
        incident_date=date(2025, 8, 1),
        cancellation_date=date(2025, 7, 1),
    )
    res = RatingEngine.check_date_eligibility(req)
    assert res.is_eligible is False
    assert res.status == "INELIGIBLE_CANCELLED"

def test_claim_calculation_with_deductible_and_limit():
    req = ClaimCalculationRequest(
        claimed_amount=Decimal("15000.00"),
        coverage_limit=Decimal("50000.00"),
        deductible=Decimal("1000.00"),
        coinsurance_percentage=Decimal("1.00"),
        already_paid_to_date=Decimal("0.00"),
    )
    res = RatingEngine.calculate_claim_payout(req)
    assert res.recommended_payout == Decimal("14000.00")
    assert res.capped_by_limit is False

def test_claim_calculation_exceeding_limit():
    req = ClaimCalculationRequest(
        claimed_amount=Decimal("60000.00"),
        coverage_limit=Decimal("50000.00"),
        deductible=Decimal("1000.00"),
        coinsurance_percentage=Decimal("1.00"),
        already_paid_to_date=Decimal("10000.00"),
    )
    res = RatingEngine.calculate_claim_payout(req)
    # Remaining limit is 50,000 - 10,000 = 40,000
    assert res.recommended_payout == Decimal("40000.00")
    assert res.capped_by_limit is True

def test_claim_calculation_exclusion():
    req = ClaimCalculationRequest(
        claimed_amount=Decimal("5000.00"),
        coverage_limit=Decimal("50000.00"),
        deductible=Decimal("500.00"),
        is_excluded_event=True,
        exclusion_reason="Flood damage excluded under basic homeowner policy",
    )
    res = RatingEngine.calculate_claim_payout(req)
    assert res.recommended_payout == Decimal("0.00")
    assert res.status == "EXCLUDED_LOSS"
