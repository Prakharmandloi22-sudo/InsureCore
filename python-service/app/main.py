from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from uuid import uuid4
import time
from app.api.routes import router as api_router

app = FastAPI(
    title="InsureCore Rating, Eligibility & Claims Analytics Engine",
    version="1.0.0",
    description="Actuarial precision calculation and claims analytics engine using Decimal arithmetic and explicit rule versions."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_correlation_and_timing_headers(request: Request, call_next):
    corr_id = request.headers.get("x-correlation-id", f"corr_{uuid4().hex[:12]}")
    start_time = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start_time) * 1000
    response.headers["x-correlation-id"] = corr_id
    response.headers["x-process-time-ms"] = f"{duration_ms:.2f}"
    return response

@app.get("/health")
def health_check():
    return {
        "status": "HEALTHY",
        "service": "insurecore-rating-analytics",
        "precision": "Python Decimal (Fixed-point arithmetic)",
        "versions_supported": ["v1_2024", "v2_2025"],
    }

app.include_router(api_router, prefix="/api/v1")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
