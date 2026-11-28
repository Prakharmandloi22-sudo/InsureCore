from decimal import Decimal
from datetime import date
from app.models import (
    ClaimRecordInput,
    AnalyticsSummaryRequest,
    AnomalyScoreRequest,
    ProductType,
)
from app.analytics.engine import ClaimsAnalyticsEngine

def test_claims_analytics_summary():
    req = AnalyticsSummaryRequest(
        claims=[
            ClaimRecordInput(
                claim_id="clm_001",
                policyholder_id="usr_01",
                policy_id="pol_01",
                product_type=ProductType.AUTO_COMPREHENSIVE,
                coverage_limit=Decimal("50000.00"),
                claimed_amount=Decimal("3500.00"),
                approved_amount=Decimal("3000.00"),
                paid_amount=Decimal("2500.00"),
                status="SETTLED",
                incident_date=date(2026, 3, 10),
                submission_date=date(2026, 3, 11),
                policy_effective_date=date(2026, 1, 1),
                settlement_date=date(2026, 3, 20),
            ),
            ClaimRecordInput(
                claim_id="clm_002",
                policyholder_id="usr_02",
                policy_id="pol_02",
                product_type=ProductType.PROPERTY_HOMEOWNERS,
                coverage_limit=Decimal("500000.00"),
                claimed_amount=Decimal("12000.00"),
                approved_amount=Decimal("10000.00"),
                paid_amount=Decimal("0.00"),
                status="APPROVED",
                incident_date=date(2026, 4, 1),
                submission_date=date(2026, 4, 2),
                policy_effective_date=date(2026, 2, 1),
            ),
        ]
    )
    res = ClaimsAnalyticsEngine.generate_summary(req)
    assert res.total_claims_count == 2
    assert res.total_claimed_volume == Decimal("15500.00")
    assert res.claims_by_status["SETTLED"] == 1
    assert res.claims_by_status["APPROVED"] == 1
    assert res.claims_by_product[ProductType.AUTO_COMPREHENSIVE.value] == 1
    assert res.average_processing_time_days > 0.0

def test_anomaly_detection_inception_proximity():
    claim = ClaimRecordInput(
        claim_id="clm_suspicious",
        policyholder_id="usr_03",
        policy_id="pol_03",
        product_type=ProductType.AUTO_COMPREHENSIVE,
        coverage_limit=Decimal("50000.00"),
        claimed_amount=Decimal("48000.00"), # 96% of limit!
        status="SUBMITTED",
        incident_date=date(2026, 1, 4), # 3 days after inception
        submission_date=date(2026, 1, 5),
        policy_effective_date=date(2026, 1, 1),
    )
    req = AnomalyScoreRequest(claim=claim, prior_claims=[])
    res = ClaimsAnalyticsEngine.calculate_anomaly_score(req)
    assert res.anomaly_score >= 0.50
    assert any("INCEPTION_PROXIMITY_ALERT" in ind for ind in res.indicators_triggered)
    assert any("HIGH_LIMIT_RATIO_ALERT" in ind for ind in res.indicators_triggered)
