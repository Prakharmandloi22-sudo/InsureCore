from fastapi import APIRouter, HTTPException, status
from typing import Dict, Any
from app.models import (
    RatingRequest,
    RatingResponse,
    DateEligibilityRequest,
    DateEligibilityResponse,
    ClaimCalculationRequest,
    ClaimCalculationResponse,
    AnalyticsSummaryRequest,
    AnalyticsSummaryResponse,
    AnomalyScoreRequest,
    AnomalyScoreResponse,
    RuleVersion,
)
from app.rating.engine import RatingEngine
from app.analytics.engine import ClaimsAnalyticsEngine
from app.rating.rules import BASE_RATES, COVERAGE_UNIT_RATES, DISCOUNT_CODES

router = APIRouter()

@router.post("/rating/calculate-premium", response_model=RatingResponse, tags=["Rating Engine"])
def calculate_premium(req: RatingRequest):
    try:
        return RatingEngine.calculate_premium(req)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Rating calculation error: {str(e)}",
        )

@router.post("/rating/validate-eligibility", response_model=DateEligibilityResponse, tags=["Rating Engine"])
def validate_date_eligibility(req: DateEligibilityRequest):
    return RatingEngine.check_date_eligibility(req)

@router.post("/rating/calculate-claim-payout", response_model=ClaimCalculationResponse, tags=["Rating Engine"])
def calculate_claim_payout(req: ClaimCalculationRequest):
    return RatingEngine.calculate_claim_payout(req)

@router.get("/rating/rules", tags=["Rating Engine"])
def get_rating_rules() -> Dict[str, Any]:
    return {
        "active_versions": [RuleVersion.V1_2024.value, RuleVersion.V2_2025.value],
        "default_version": RuleVersion.V2_2025.value,
        "base_rates": {
            v.value: {k.value: str(val) for k, val in rates.items()}
            for v, rates in BASE_RATES.items()
        },
        "coverage_unit_rates": {
            v.value: {k.value: str(val) for k, val in rates.items()}
            for v, rates in COVERAGE_UNIT_RATES.items()
        },
        "discounts_available": {k: str(val) for k, val in DISCOUNT_CODES.items()},
    }

@router.post("/analytics/claims-summary", response_model=AnalyticsSummaryResponse, tags=["Claims Analytics"])
def get_claims_summary(req: AnalyticsSummaryRequest):
    return ClaimsAnalyticsEngine.generate_summary(req)

@router.post("/analytics/anomaly-score", response_model=AnomalyScoreResponse, tags=["Claims Analytics"])
def compute_anomaly_score(req: AnomalyScoreRequest):
    return ClaimsAnalyticsEngine.calculate_anomaly_score(req)
