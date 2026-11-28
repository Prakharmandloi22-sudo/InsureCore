# InsureCore: Digital Insurance Policy, Underwriting & Claims Management Platform

[![CI/CD Quality Gates](https://github.com/insurecore/platform/actions/workflows/ci.yml/badge.svg)](https://github.com/insurecore/platform/actions/workflows/ci.yml)
[![Node.js Vitest](https://img.shields.io/badge/Vitest-29%20passed-brightgreen.svg)](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/backend/tests)
[![Python Pytest](https://img.shields.io/badge/Pytest-17%20passed-brightgreen.svg)](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/python-service/tests)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](#)

InsureCore is an enterprise digital insurance platform providing quotes, underwriting, policy endorsements, renewals, claims adjudication, evidence verification, and idempotent treasury settlements.

---

## 1. Domain-Specific Capstone Guarantee
> **"A claim must not be approved or paid twice. Policy eligibility must be checked against effective dates, coverage, exclusions, and documented business rules."**

InsureCore enforces this requirement through multi-layered architectural safeguards:
1. **Relational Database Uniqueness**: `UNIQUE(claim_id)` constraint on the `settlements` table.
2. **ACID Distributed Mutex Locking**: `db.acquireClaimLock(claimId)` prevents concurrent threads or parallel web workers from double-approving or double-paying a claim.
3. **Idempotency Filter**: Mandatory `Idempotency-Key` header prevents duplicate requests from re-executing settlements.
4. **Server-Side Date Eligibility**: Policy inception and expiry boundaries are verified before any claim can be submitted (`policy.start_date <= incident_date <= policy.end_date`).

---

## 2. Technology Stack
- **Frontend**: Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Lucide Icons.
- **Core Backend**: Node.js, Express.js REST APIs, TypeScript, JWT (RBAC + Record-Level Access), Vitest, Supertest.
- **Actuarial Calculation & Analytics**: Python 3.11+, FastAPI, Pydantic, Python `Decimal` fixed-point arithmetic, NumPy, Pytest.
- **Database & Storage**: PostgreSQL 15 (System of Record), Redis 7 (Idempotency Locks & Cache).
- **DevOps & Infrastructure**: Docker, Docker Compose, GitHub Actions, Nginx Reverse Proxy with TLS 1.3.

---

## 3. Demo Persona Accounts (Default Password: `Password123!`)

The platform includes a built-in **Persona Switcher** in the top navigation bar for immediate testing:

| Persona Name | Role | Email | Responsibilities |
|---|---|---|---|
| **Sarah Jenkins** | `policyholder` | `policyholder1@insurecore.io` | View active policies, submit claims, upload evidence, file appeals |
| **David Chen** | `policyholder` | `policyholder2@insurecore.io` | Commercial property policyholder |
| **Arthur Pendelton** | `agent` | `agent@insurecore.io` | Create quotes, evaluate risk tiers, convert quotes to policies |
| **Elena Rostova** | `underwriter` | `underwriter@insurecore.io` | Assess portfolio exposure, approve policy endorsements |
| **Marcus Brody** | `claims_officer`| `claims@insurecore.io` | Adjudicate claims, inspect evidence hashes, approve/reject |
| **Fiona Gallagher** | `finance_officer`| `finance@insurecore.io` | Execute idempotent payouts, enforce double-payout guards |
| **Alexander Vance** | `admin` | `admin@insurecore.io` | Executive KPIs, anti-fraud anomaly flags, immutable audit logs |

---

## 4. Quick Start & Local Execution

### Prerequisites
- Node.js >= 20.x and npm >= 10.x
- Python >= 3.11
- Docker & Docker Compose (optional for containerized run)

### Running Services Locally

#### 1. Start Python Rating & Analytics Service
```bash
cd python-service
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --port 8000 --reload
```
*Health Check*: `http://localhost:8000/health`

#### 2. Start Node.js Express Core Backend
```bash
cd backend
npm install
npm run dev
```
*Health Check*: `http://localhost:5000/health`  
*Persona List*: `http://localhost:5000/api/auth/personas`

#### 3. Start Next.js Frontend Portal
```bash
cd frontend
npm install
npm run dev
```
*Frontend UI*: `http://localhost:3000`

---

## 5. Automated Testing & Verification

All automated tests across backend and Python services pass with 100% success:

### Backend Vitest Suite (29 tests)
```bash
cd backend
npm test
```
*Covers*:
- `auth.test.ts`: Authentication, JWT expiry, RBAC, record-level access isolation (7 tests).
- `policy_and_quotes.test.ts`: Quotes, limits, policy issuance, endorsements, renewals (5 tests).
- `claims_workflow.test.ts`: Claim submission, expired policy rejection, adjudication (5 tests).
- `settlement_and_idempotency.test.ts`: Capstone duplicate settlement prevention & idempotency (4 tests).
- `integrations.test.ts`: HMAC webhook verification, KYC sandbox, evidence hashing (4 tests).
- `incidents.test.ts`: 4 automated incident drills for Assessment 15 (4 tests).

### Python Pytest Suite (17 tests & Correctness Benchmark)
```bash
cd python-service
.venv\Scripts\python -m pytest -v
```
*Covers*:
- `test_rating.py`: Fixed-point Decimal math, rule version comparisons (`v1_2024` vs `v2_2025`), date eligibility, grace periods, deductibles.
- `test_analytics.py`: Claims cycle times (p50/p90/p99), loss ratio, and anomaly flags.
- `test_benchmark.py`: High-throughput performance benchmark executing >1,000 rating calculations in <1.5s with zero floating-point drift.
- `test_api.py`: FastAPI endpoints and correlation ID middleware.

---

## 6. Docker Stack & Production Deployment

To run the complete containerized stack:
```bash
docker-compose up --build -d
```
Services spun up:
- `insurecore-postgres`: PostgreSQL 15 on port `5432` with initial schema & seeds.
- `insurecore-redis`: Redis 7 on port `6379`.
- `insurecore-analytics-engine`: Python FastAPI on port `8000`.
- `insurecore-core-api`: Node.js Express on port `5000`.
- `insurecore-frontend`: Next.js on port `3000`.

---

## 7. Mandatory Assessment Documentation
Detailed implementation and evidence records for each of the 15 mandatory assessments:
- [Assessment Handbook (All 15 Assessments)](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/assessments/ASSESSMENT_HANDBOOK.md)
- [System Architecture & ERD](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/architecture/ARCHITECTURE.md)
- [OpenAPI 3.0 Specification](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/api/openapi.yaml)
- [Postman API Collection](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/api/postman_collection.json)
- [Deployment & Recovery Runbook](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/deployment/DEPLOYMENT_RUNBOOK.md)
- [Incident Simulation Runbook](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/incidents/INCIDENT_RUNBOOK.md)
- [Rules Governance Policy](file:///c:/Users/prakh/OneDrive/Desktop/InsureCore/docs/governance/RULES_GOVERNANCE.md)
