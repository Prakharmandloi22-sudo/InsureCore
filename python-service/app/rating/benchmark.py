"""
Performance and Correctness Benchmark for Assessment 05
Measures throughput and deterministic accuracy of Decimal rating calculations.
"""
import time
from decimal import Decimal
from app.models import RatingRequest, ProductType, RuleVersion
from app.rating.engine import RatingEngine

def run_benchmark(iterations: int = 5000):
    print(f"--- Running Rating Engine Benchmark ({iterations} iterations) ---")
    req = RatingRequest(
        rule_version=RuleVersion.V2_2025,
        product_type=ProductType.AUTO_COMPREHENSIVE,
        insured_age=34,
        coverage_limit=Decimal("150000.00"),
        deductible=Decimal("1000.00"),
        risk_score=Decimal("1.15"),
        prior_claims_count=1,
        policy_term_months=12,
        discounts=["GOOD_DRIVER", "MULTI_POLICY"],
    )

    # Correctness check on first iteration
    first_res = RatingEngine.calculate_premium(req)
    assert first_res.total_annual_premium > Decimal("0.00"), "Premium must be positive"
    assert isinstance(first_res.total_annual_premium, Decimal), "Must return Decimal"

    start_time = time.perf_counter()
    for _ in range(iterations):
        res = RatingEngine.calculate_premium(req)
        # Ensure identical deterministic result
        assert res.total_annual_premium == first_res.total_annual_premium

    elapsed = time.perf_counter() - start_time
    ops_per_sec = iterations / elapsed
    print(f"Completed {iterations} rating calculations in {elapsed:.4f}s")
    print(f"Throughput: {ops_per_sec:,.2f} evaluations/sec")
    print(f"Sample Annual Premium: ${first_res.total_annual_premium}")
    print(f"Sample Monthly Installment: ${first_res.monthly_installment}")
    return ops_per_sec

if __name__ == "__main__":
    run_benchmark(5000)
