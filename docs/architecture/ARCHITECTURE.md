# InsureCore Architecture & Technical Design Document

## 1. System Overview
InsureCore is a high-reliability digital insurance policy administration, actuarial rating, and claims management platform. It implements a decoupled modular microservice architecture combining Node.js Express (business API and system of record), Python FastAPI (actuarial calculation and claims analytics engine), and Next.js 14 App Router (responsive multi-persona portal).

```mermaid
flowchart TD
    Client["Browser / Next.js 14 App Router<br>(Port 3000)"]
    Nginx["Nginx Reverse Proxy / SSL<br>(Port 80/443)"]
    CoreAPI["Node.js / Express Core REST API<br>(Port 5000)"]
    PythonEngine["Python FastAPI Calculation & Analytics<br>(Port 8000)"]
    Postgres[("PostgreSQL 15 System of Record<br>(Port 5432)")]
    Redis[("Redis 7 Cache & Distributed Mutex<br>(Port 6379)")]

    Client -->|HTTPS / WSS| Nginx
    Nginx -->|/ | Client
    Nginx -->|/api/*| CoreAPI
    Nginx -->|/analytics/*| PythonEngine
    CoreAPI -->|Actuarial Requests| PythonEngine
    CoreAPI -->|ACID Transactions & Audit Triggers| Postgres
    CoreAPI -->|Idempotency Keys & Locks| Redis
```

## 2. Service Responsibilities & Entity Ownership
- **Node.js Core API**: Owns authoritative business records: `users`, `insured_parties`, `products`, `coverage_options`, `quotes`, `policies`, `policy_endorsements`, `policy_renewals`, `claims`, `claim_evidence`, `claim_assessments`, `claim_appeals`, `settlements`, `idempotency_keys`, and `audit_logs`.
- **Python FastAPI Service**: Stateless calculation engine owning actuarial rating rules (`v1_2024`, `v2_2025`), Decimal math, policy date eligibility verification, deductible calculations, and synthetic claims analytics / anomaly detection algorithms.
- **PostgreSQL**: System of record guaranteeing referential integrity, constraints (`chk_policy_dates`, `uq_product_coverage_code`), and immutable audit triggers.
- **Redis**: Fast key-value store holding 30-second in-flight idempotency locks (`idempotency_keys`) and distributed mutual exclusion locks.

## 3. Database Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ INSURED_PARTIES : "has profile"
    USERS ||--o{ QUOTES : "creates / requests"
    PRODUCTS ||--o{ COVERAGE_OPTIONS : "defines"
    PRODUCTS ||--o{ QUOTES : "quoted on"
    QUOTES ||--|| POLICIES : "converts to"
    POLICIES ||--o{ POLICY_ENDORSEMENTS : "amends"
    POLICIES ||--o{ POLICY_RENEWALS : "renews"
    POLICIES ||--o{ CLAIMS : "covers"
    CLAIMS ||--o{ CLAIM_EVIDENCE : "supported by"
    CLAIMS ||--o{ CLAIM_ASSESSMENTS : "evaluated in"
    CLAIMS ||--o{ CLAIM_APPEALS : "disputed via"
    CLAIMS ||--|| SETTLEMENTS : "settled by (1:1 UNIQUE)"
    USERS ||--o{ AUDIT_LOGS : "acts in"

    USERS {
        string id PK
        string email UK
        string password_hash
        string full_name
        string role
        string status
    }

    POLICIES {
        string id PK
        string policy_number UK
        string quote_id FK
        string policyholder_id FK
        date start_date
        date end_date
        decimal total_sum_insured
        decimal annual_premium
        string status
    }

    CLAIMS {
        string id PK
        string claim_number UK
        string policy_id FK
        string claimant_id FK
        date incident_date
        decimal claimed_amount
        decimal approved_amount
        decimal payable_amount
        string status
        int version
    }

    SETTLEMENTS {
        string id PK
        string settlement_number UK
        string claim_id FK,UK "CRITICAL UNIQUE CONSTRAINT"
        decimal payout_amount
        string idempotency_key UK
        string status
    }
```

## 4. Claims Lifecycle & Capstone Rule State Machine

```mermaid
stateDiagram-v2
    [*] --> Submitted: Policyholder files claim
    Submitted --> UnderReview: Claims officer assigned & assesses
    UnderReview --> Approved: Verified evidence & deductible applied
    UnderReview --> Rejected: Peril excluded or date pre-inception
    Rejected --> Appealed: Policyholder files formal appeal
    Appealed --> UnderReview: Senior officer re-evaluates
    Appealed --> Closed: Appeal upheld
    Approved --> Settled: Idempotent Payout Executed (MUTEX LOCK)
    Settled --> Closed: Archive
    Closed --> [*]
```

## 5. Domain Capstone Implementation Guarantee
**Rule**: *"A claim must not be approved or paid twice. Policy eligibility must be checked against effective dates, coverage, exclusions, and documented business rules."*

Implemented safeguards:
1. **Database Constraint**: `UNIQUE(claim_id)` in `settlements` table.
2. **ACID Transaction Mutex**: `db.acquireClaimLock(claimId)` prevents concurrent threads from executing parallel payouts.
3. **Idempotency Filter**: Mandatory `Idempotency-Key` header cached in Redis / DB returns deterministic replays without re-executing transactions.
4. **Date Window Guard**: `policy.start_date <= incident_date <= policy.end_date` enforced server-side before claim submission is permitted.
