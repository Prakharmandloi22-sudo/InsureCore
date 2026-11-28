from decimal import Decimal
from datetime import date
from typing import List, Optional, Dict
from enum import Enum
from pydantic import BaseModel, Field, field_validator

class RiskTier(str, Enum):
    PREFERRED = "preferred"
    STANDARD = "standard"
    SUBSTANDARD = "substandard"
    HIGH_RISK = "high_risk"

class ProductCategory(str, Enum):
    AUTO = "auto"
    PROPERTY = "property"
    LIFE = "life"
    HEALTH = "health"

class SelectedCoverage(BaseModel):
    code: str
    limit: Decimal = Field(..., gt=0)
    deductible: Optional[Decimal] = Field(default=Decimal("0.00"), ge=0)

class PremiumCalculationRequest(BaseModel):
    product_category: ProductCategory
    product_code: str
    sum_insured: Decimal = Field(..., gt=0)
    deductible: Decimal = Field(..., ge=0)
    risk_tier: RiskTier = RiskTier.STANDARD
    applicant_age: int = Field(..., ge=18, le=100)
    selected_coverages: List[SelectedCoverage] = []
    rules_version: str = "v1.0.0"

    @field_validator("rules_version")
    def validate_rules_version(cls, v: str) -> str:
        if v not in ["v1.0.0", "v1.1.0"]:
            raise ValueError(f"Unsupported rules_version: {v}. Supported versions: v1.0.0, v1.1.0")
        return v

class PremiumCalculationResponse(BaseModel):
    product_code: str
    rules_version: str
    base_premium: Decimal
    risk_multiplier: Decimal
    age_factor: Decimal
    deductible_discount: Decimal
    coverage_addon_total: Decimal
    annual_premium: Decimal
    monthly_installment: Decimal
    breakdown: Dict[str, str]

class EligibilityCheckRequest(BaseModel):
    policy_id: str
    policy_status: str
    policy_start_date: date
    policy_end_date: date
    incident_date: date
    claim_type: str
    claimed_amount: Decimal = Field(..., gt=0)
    policy_limit: Decimal = Field(..., gt=0)
    policy_deductible: Decimal = Field(..., ge=0)
    covered_perils: List[str]
    exclusions: List[str] = []
    waiting_period_days: int = 0

class EligibilityCheckResponse(BaseModel):
    is_eligible: bool
    reasons: List[str]
    date_valid: bool
    peril_covered: bool
    policy_active: bool
    waiting_period_satisfied: bool

class ClaimAdjudicationRequest(BaseModel):
    claimed_amount: Decimal = Field(..., gt=0)
    policy_limit: Decimal = Field(..., gt=0)
    deductible: Decimal = Field(..., ge=0)
    coinsurance_rate: Decimal = Field(default=Decimal("1.00"), ge=0, le=1) # 1.0 = 100% covered after deductible
    rules_version: str = "v1.0.0"

class ClaimAdjudicationResponse(BaseModel):
    claimed_amount: Decimal
    applicable_limit: Decimal
    deductible_subtracted: Decimal
    calculated_payable: Decimal
    excess_uncovered: Decimal
    adjudication_rules_version: str

class ClaimDataRecord(BaseModel):
    claim_id: str
    policy_id: str
    claimant_id: str
    product_category: str
    claimed_amount: Decimal
    paid_amount: Decimal
    status: str
    incident_date: date
    reported_date: date
    policy_start_date: date
    settled_date: Optional[date] = None

class AnalyticsSummaryRequest(BaseModel):
    claims: List[ClaimDataRecord]

class AnomalyFlag(BaseModel):
    claim_id: str
    flag_type: str
    severity: str
    description: str

class AnalyticsSummaryResponse(BaseModel):
    total_claims_count: int
    total_claimed_value: Decimal
    total_paid_value: Decimal
    average_severity: Decimal
    claims_by_status: Dict[str, int]
    claims_by_category: Dict[str, int]
    average_cycle_time_days: float
    anomalies_detected: List[AnomalyFlag]
