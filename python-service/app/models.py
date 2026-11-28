from decimal import Decimal
from enum import Enum
from typing import List, Optional, Dict, Any
from datetime import date, datetime
from pydantic import BaseModel, Field, field_validator

class ProductType(str, Enum):
    AUTO_COMPREHENSIVE = "AUTO_COMPREHENSIVE"
    PROPERTY_HOMEOWNERS = "PROPERTY_HOMEOWNERS"
    HEALTH_INDIVIDUAL = "HEALTH_INDIVIDUAL"
    TERM_LIFE = "TERM_LIFE"

class RuleVersion(str, Enum):
    V1_2024 = "v1_2024"
    V2_2025 = "v2_2025"

class CoverageOption(BaseModel):
    code: str
    name: str
    limit: Decimal = Field(..., gt=0)
    deductible: Decimal = Field(default=Decimal("0.00"), ge=0)

class RatingRequest(BaseModel):
    rule_version: RuleVersion = RuleVersion.V2_2025
    product_type: ProductType
    insured_age: int = Field(..., ge=18, le=100)
    coverage_limit: Decimal = Field(..., gt=0)
    deductible: Decimal = Field(..., ge=0)
    risk_score: Decimal = Field(default=Decimal("1.00"), ge=Decimal("0.50"), le=Decimal("3.00"))
    prior_claims_count: int = Field(default=0, ge=0)
    policy_term_months: int = Field(default=12, ge=1, le=36)
    discounts: List[str] = Field(default_factory=list)
    custom_factors: Dict[str, Any] = Field(default_factory=dict)

class PremiumBreakdownItem(BaseModel):
    description: str
    factor: Decimal
    amount: Decimal

class RatingResponse(BaseModel):
    rule_version: RuleVersion
    product_type: ProductType
    annual_base_premium: Decimal
    risk_adjusted_premium: Decimal
    deductible_discount: Decimal
    prior_claims_surcharge: Decimal
    applied_discounts_total: Decimal
    total_annual_premium: Decimal
    term_premium: Decimal
    monthly_installment: Decimal
    breakdown: List[PremiumBreakdownItem]
    calculation_timestamp: datetime = Field(default_factory=datetime.utcnow)

class DateEligibilityRequest(BaseModel):
    policy_effective_date: date
    policy_expiry_date: date
    incident_date: date
    cancellation_date: Optional[date] = None
    grace_period_days: int = 30

class DateEligibilityResponse(BaseModel):
    is_eligible: bool
    status: str
    reason: str
    incident_date: date
    policy_effective_date: date
    policy_expiry_date: date
    days_from_effective: int
    is_within_grace_period: bool

class ClaimCalculationRequest(BaseModel):
    claimed_amount: Decimal = Field(..., gt=0)
    coverage_limit: Decimal = Field(..., gt=0)
    deductible: Decimal = Field(..., ge=0)
    coinsurance_percentage: Decimal = Field(default=Decimal("1.00"), ge=0, le=1) # 1.00 = 100% insurer pay after deductible
    already_paid_to_date: Decimal = Field(default=Decimal("0.00"), ge=0)
    is_excluded_event: bool = False
    exclusion_reason: Optional[str] = None

class ClaimCalculationResponse(BaseModel):
    claimed_amount: Decimal
    covered_loss_base: Decimal
    applicable_deductible: Decimal
    insurer_share_after_deductible: Decimal
    remaining_coverage_limit: Decimal
    recommended_payout: Decimal
    capped_by_limit: bool
    status: str
    notes: List[str]

class ClaimRecordInput(BaseModel):
    claim_id: str
    policy_id: str
    policyholder_id: str
    product_type: ProductType
    coverage_limit: Decimal
    claimed_amount: Decimal
    approved_amount: Optional[Decimal] = None
    paid_amount: Optional[Decimal] = None
    status: str
    policy_effective_date: date
    incident_date: date
    submission_date: date
    settlement_date: Optional[date] = None

class AnalyticsSummaryRequest(BaseModel):
    claims: List[ClaimRecordInput]

class AnalyticsSummaryResponse(BaseModel):
    total_claims_count: int
    total_claimed_volume: Decimal
    total_approved_volume: Decimal
    total_paid_volume: Decimal
    claims_by_status: Dict[str, int]
    claims_by_product: Dict[str, int]
    average_processing_time_days: float
    p50_processing_time_days: float
    p90_processing_time_days: float
    p99_processing_time_days: float
    loss_ratio_percentage: float

class AnomalyScoreRequest(BaseModel):
    claim: ClaimRecordInput
    prior_claims: List[ClaimRecordInput] = Field(default_factory=list)

class AnomalyScoreResponse(BaseModel):
    claim_id: str
    anomaly_score: float # 0.0 to 1.0
    risk_tier: str # LOW, MEDIUM, HIGH, CRITICAL
    indicators_triggered: List[str]
    human_review_required: bool
    disclaimer: str = "Informational indicator only; does not replace human adjudicator review."
