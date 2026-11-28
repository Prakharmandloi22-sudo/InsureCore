from decimal import Decimal
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "HEALTHY"
    assert "Decimal" in data["precision"]

def test_rating_rules_endpoint():
    response = client.get("/api/v1/rating/rules")
    assert response.status_code == 200
    data = response.json()
    assert "v2_2025" in data["active_versions"]
    assert "base_rates" in data

def test_calculate_premium_api():
    payload = {
        "rule_version": "v2_2025",
        "product_type": "AUTO_COMPREHENSIVE",
        "insured_age": 30,
        "coverage_limit": "80000.00",
        "deductible": "500.00",
        "risk_score": "1.00",
        "prior_claims_count": 0,
        "policy_term_months": 12,
        "discounts": ["GOOD_DRIVER"],
    }
    response = client.post("/api/v1/rating/calculate-premium", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert float(data["total_annual_premium"]) > 0
    assert "breakdown" in data
    assert response.headers.get("x-correlation-id") is not None

def test_validate_eligibility_api():
    payload = {
        "policy_effective_date": "2025-01-01",
        "policy_expiry_date": "2026-01-01",
        "incident_date": "2025-07-20",
    }
    response = client.post("/api/v1/rating/validate-eligibility", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_eligible"] is True
    assert data["status"] == "ELIGIBLE_IN_FORCE"
