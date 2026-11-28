from decimal import Decimal
from datetime import date
from typing import List, Dict
from app.models.schemas import ClaimDataRecord, AnalyticsSummaryResponse, AnomalyFlag
from app.core.rating_engine import quantize_money

def compute_claims_analytics(claims: List[ClaimDataRecord]) -> AnalyticsSummaryResponse:
    if not claims:
        return AnalyticsSummaryResponse(
            total_claims_count=0,
            total_claimed_value=Decimal("0.00"),
            total_paid_value=Decimal("0.00"),
            average_severity=Decimal("0.00"),
            claims_by_status={},
            claims_by_category={},
            average_cycle_time_days=0.0,
            anomalies_detected=[]
        )

    total_count = len(claims)
    total_claimed = sum((c.claimed_amount for c in claims), Decimal("0.00"))
    total_paid = sum((c.paid_amount for c in claims), Decimal("0.00"))
    avg_severity = quantize_money(total_paid / Decimal(total_count)) if total_count > 0 else Decimal("0.00")

    status_counts: Dict[str, int] = {}
    category_counts: Dict[str, int] = {}
    cycle_days_list: List[int] = []
    anomalies: List[AnomalyFlag] = []

    # Frequency tracking by claimant
    claimant_history: Dict[str, List[date]] = {}

    for c in claims:
        # Tally status
        st = c.status.lower()
        status_counts[st] = status_counts.get(st, 0) + 1

        # Tally category
        cat = c.product_category.lower()
        category_counts[cat] = category_counts.get(cat, 0) + 1

        # Cycle time (incident to settlement if settled)
        if c.settled_date:
            cycle_days = (c.settled_date - c.reported_date).days
            if cycle_days >= 0:
                cycle_days_list.append(cycle_days)

        # Anomaly Check 1: Inception proximity (< 7 days between policy start and incident)
        days_from_start = (c.incident_date - c.policy_start_date).days
        if 0 <= days_from_start <= 7:
            anomalies.append(AnomalyFlag(
                claim_id=c.claim_id,
                flag_type="RAPID_LOSS_POST_INCEPTION",
                severity="MEDIUM",
                description=f"Loss occurred {days_from_start} days after policy inception."
            ))

        # Anomaly Check 2: High severity / large round numbers or high claims
        if c.claimed_amount >= Decimal("50000.00"):
            anomalies.append(AnomalyFlag(
                claim_id=c.claim_id,
                flag_type="HIGH_VALUE_EXPOSURE",
                severity="HIGH",
                description=f"Claim amount ${c.claimed_amount} exceeds elevated threshold ($50,000)."
            ))

        # Claimant history
        if c.claimant_id not in claimant_history:
            claimant_history[c.claimant_id] = []
        claimant_history[c.claimant_id].append(c.incident_date)

    # Anomaly Check 3: Frequent claimant (> 2 claims within 90 days)
    for claimant, dates in claimant_history.items():
        if len(dates) >= 2:
            sorted_dates = sorted(dates)
            for i in range(len(sorted_dates) - 1):
                if (sorted_dates[i+1] - sorted_dates[i]).days <= 90:
                    anomalies.append(AnomalyFlag(
                        claim_id=f"CLAIMANT_{claimant}",
                        flag_type="FREQUENT_CLAIMANT_ACTIVITY",
                        severity="HIGH",
                        description=f"Claimant filed multiple claims within {(sorted_dates[i+1] - sorted_dates[i]).days} days."
                    ))
                    break

    avg_cycle = float(sum(cycle_days_list) / len(cycle_days_list)) if cycle_days_list else 0.0

    return AnalyticsSummaryResponse(
        total_claims_count=total_count,
        total_claimed_value=quantize_money(total_claimed),
        total_paid_value=quantize_money(total_paid),
        average_severity=avg_severity,
        claims_by_status=status_counts,
        claims_by_category=category_counts,
        average_cycle_time_days=round(avg_cycle, 1),
        anomalies_detected=anomalies
    )
