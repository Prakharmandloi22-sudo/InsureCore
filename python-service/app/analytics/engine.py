from decimal import Decimal
from typing import List, Dict
import numpy as np
from datetime import date
from app.models import (
    ClaimRecordInput,
    AnalyticsSummaryRequest,
    AnalyticsSummaryResponse,
    AnomalyScoreRequest,
    AnomalyScoreResponse,
)

class ClaimsAnalyticsEngine:
    @staticmethod
    def generate_summary(req: AnalyticsSummaryRequest) -> AnalyticsSummaryResponse:
        claims = req.claims
        total_count = len(claims)

        if total_count == 0:
            return AnalyticsSummaryResponse(
                total_claims_count=0,
                total_claimed_volume=Decimal("0.00"),
                total_approved_volume=Decimal("0.00"),
                total_paid_volume=Decimal("0.00"),
                claims_by_status={},
                claims_by_product={},
                average_processing_time_days=0.0,
                p50_processing_time_days=0.0,
                p90_processing_time_days=0.0,
                p99_processing_time_days=0.0,
                loss_ratio_percentage=0.0,
            )

        total_claimed = sum((c.claimed_amount for c in claims), Decimal("0.00"))
        total_approved = sum((c.approved_amount or Decimal("0.00") for c in claims), Decimal("0.00"))
        total_paid = sum((c.paid_amount or Decimal("0.00") for c in claims), Decimal("0.00"))

        status_counts: Dict[str, int] = {}
        product_counts: Dict[str, int] = {}
        durations: List[float] = []

        for c in claims:
            status_counts[c.status] = status_counts.get(c.status, 0) + 1
            prod = c.product_type.value
            product_counts[prod] = product_counts.get(prod, 0) + 1

            if c.settlement_date:
                days = (c.settlement_date - c.submission_date).days
                durations.append(max(0.0, float(days)))

        if durations:
            avg_duration = float(np.mean(durations))
            p50 = float(np.percentile(durations, 50))
            p90 = float(np.percentile(durations, 90))
            p99 = float(np.percentile(durations, 99))
        else:
            avg_duration = 0.0
            p50 = 0.0
            p90 = 0.0
            p99 = 0.0

        # Loss ratio: total paid out / total estimated premium exposure
        # For synthetic summary, if total_claimed > 0, ratio of paid to claimed
        loss_ratio = float((total_paid / total_claimed * 100)) if total_claimed > 0 else 0.0

        return AnalyticsSummaryResponse(
            total_claims_count=total_count,
            total_claimed_volume=total_claimed,
            total_approved_volume=total_approved,
            total_paid_volume=total_paid,
            claims_by_status=status_counts,
            claims_by_product=product_counts,
            average_processing_time_days=round(avg_duration, 2),
            p50_processing_time_days=round(p50, 2),
            p90_processing_time_days=round(p90, 2),
            p99_processing_time_days=round(p99, 2),
            loss_ratio_percentage=round(loss_ratio, 2),
        )

    @staticmethod
    def calculate_anomaly_score(req: AnomalyScoreRequest) -> AnomalyScoreResponse:
        claim = req.claim
        prior = req.prior_claims
        score = 0.0
        indicators: List[str] = []

        # 1. Inception proximity alert: Claim filed within 7 days of policy start
        days_since_inception = (claim.incident_date - claim.policy_effective_date).days
        if 0 <= days_since_inception <= 7:
            score += 0.35
            indicators.append(f"INCEPTION_PROXIMITY_ALERT: Loss occurred {days_since_inception} days after policy inception.")
        elif days_since_inception < 0:
            score += 0.60
            indicators.append(f"PRE_INCEPTION_LOSS: Loss occurred {abs(days_since_inception)} days before policy start date.")

        # 2. High coverage limit ratio: Claim is >= 90% of max policy coverage
        if claim.coverage_limit > 0:
            ratio = float(claim.claimed_amount / claim.coverage_limit)
            if ratio >= 0.90:
                score += 0.25
                indicators.append(f"HIGH_LIMIT_RATIO_ALERT: Claimed amount is {ratio*100:.1f}% of total coverage limit.")

        # 3. Frequent claimant heuristic: policyholder has >= 2 claims in the last 90 days
        recent_claims = 0
        duplicate_amount_count = 0
        for p in prior:
            if p.policyholder_id == claim.policyholder_id and p.claim_id != claim.claim_id:
                days_diff = abs((claim.submission_date - p.submission_date).days)
                if days_diff <= 90:
                    recent_claims += 1
                if p.claimed_amount == claim.claimed_amount:
                    duplicate_amount_count += 1

        if recent_claims >= 2:
            score += 0.20
            indicators.append(f"FREQUENT_CLAIMANT_ALERT: Policyholder has submitted {recent_claims} claims in past 90 days.")

        # 4. Duplicate amount suspicion
        if duplicate_amount_count > 0:
            score += 0.25
            indicators.append(f"DUPLICATE_AMOUNT_SUSPICION: Same claimed amount (${claim.claimed_amount:,.2f}) found on another claim.")

        # 5. Round Number heuristic for large amounts (e.g., exactly $10,000 or $5,000)
        amount_int = int(claim.claimed_amount)
        if claim.claimed_amount == Decimal(str(amount_int)) and amount_int >= 2500 and (amount_int % 1000 == 0):
            score += 0.10
            indicators.append(f"ROUND_NUMBER_HEURISTIC: Exact round figure claim of ${claim.claimed_amount:,.2f}.")

        # Normalize score between 0.00 and 1.00
        final_score = min(1.0, max(0.0, score))

        if final_score >= 0.65:
            tier = "CRITICAL"
        elif final_score >= 0.40:
            tier = "HIGH"
        elif final_score >= 0.20:
            tier = "MEDIUM"
        else:
            tier = "LOW"

        return AnomalyScoreResponse(
            claim_id=claim.claim_id,
            anomaly_score=round(final_score, 2),
            risk_tier=tier,
            indicators_triggered=indicators,
            human_review_required=(tier in ["HIGH", "CRITICAL"]),
        )
