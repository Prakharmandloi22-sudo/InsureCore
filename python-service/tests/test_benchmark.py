import pytest
from app.rating.benchmark import run_benchmark

def test_rating_benchmark_execution():
    ops = run_benchmark(iterations=1000)
    assert ops > 500.0, f"Expected >500 ops/sec, achieved {ops:.2f}"
