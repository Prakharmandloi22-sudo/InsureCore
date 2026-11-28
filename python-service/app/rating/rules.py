from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any
from app.models import ProductType, RuleVersion

TWO_PLACES = Decimal("0.01")

def quantize_currency(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

# Rules Configuration with explicit versions (v1_2024 and v2_2025)
BASE_RATES: Dict[RuleVersion, Dict[ProductType, Decimal]] = {
    RuleVersion.V1_2024: {
        ProductType.AUTO_COMPREHENSIVE: Decimal("850.00"),
        ProductType.PROPERTY_HOMEOWNERS: Decimal("1200.00"),
        ProductType.HEALTH_INDIVIDUAL: Decimal("2400.00"),
        ProductType.TERM_LIFE: Decimal("450.00"),
    },
    RuleVersion.V2_2025: {
        ProductType.AUTO_COMPREHENSIVE: Decimal("900.00"),
        ProductType.PROPERTY_HOMEOWNERS: Decimal("1250.00"),
        ProductType.HEALTH_INDIVIDUAL: Decimal("2550.00"),
        ProductType.TERM_LIFE: Decimal("480.00"),
    },
}

# Coverage limit factors (rate per $1000 of coverage above minimum benchmark)
COVERAGE_UNIT_RATES: Dict[RuleVersion, Dict[ProductType, Decimal]] = {
    RuleVersion.V1_2024: {
        ProductType.AUTO_COMPREHENSIVE: Decimal("0.0045"),
        ProductType.PROPERTY_HOMEOWNERS: Decimal("0.0022"),
        ProductType.HEALTH_INDIVIDUAL: Decimal("0.0060"),
        ProductType.TERM_LIFE: Decimal("0.0012"),
    },
    RuleVersion.V2_2025: {
        ProductType.AUTO_COMPREHENSIVE: Decimal("0.0042"),
        ProductType.PROPERTY_HOMEOWNERS: Decimal("0.0020"),
        ProductType.HEALTH_INDIVIDUAL: Decimal("0.0058"),
        ProductType.TERM_LIFE: Decimal("0.0011"),
    },
}

# Deductible discount credit table
DEDUCTIBLE_DISCOUNT_PERCENTAGES: Dict[str, Decimal] = {
    "0": Decimal("0.00"),
    "250": Decimal("0.03"),
    "500": Decimal("0.06"),
    "1000": Decimal("0.12"),
    "2500": Decimal("0.20"),
    "5000": Decimal("0.28"),
}

DISCOUNT_CODES: Dict[str, Decimal] = {
    "MULTI_POLICY": Decimal("0.10"),
    "GOOD_DRIVER": Decimal("0.08"),
    "HOME_SECURITY": Decimal("0.05"),
    "NON_SMOKER": Decimal("0.15"),
    "ANNUAL_PAYMENT_IN_ADVANCE": Decimal("0.05"),
}
