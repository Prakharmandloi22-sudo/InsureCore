# Production Deployment & Disaster Recovery Runbook
**Assessment 14: Insurance Deployment & Operational Excellence**

## 1. Architecture & Network Topology
The InsureCore platform is containerized using multi-stage Alpine Docker images orchestrated with Docker Compose:
- **Nginx Reverse Proxy**: Terminating TLS 1.3 / HTTPS, enforcing security headers (HSTS, CSP, XSS protection), applying token-bucket rate limiting (30 req/s API, 5 req/s auth), and routing traffic to internal services.
- **Next.js Frontend (Port 3000)**: Server-side compiled React 18 application running as a non-privileged user (`USER node`).
- **Node.js/Express Core API (Port 5000)**: System of record for policies, quotes, claims, evidence, and settlements.
- **Python FastAPI Service (Port 8000)**: Dedicated domain calculation & analytics microservice performing fixed-point Decimal actuarial rating.
- **PostgreSQL 15 (Port 5432)**: ACID relational store with row-level locks, unique constraints, and automated audit triggers.
- **Redis 7 (Port 6379)**: In-memory store for idempotency key locking and distributed mutexes.

## 2. Environment Configuration & Secret Protection
Production secrets are managed strictly through environment injection and never committed to version control:
- Copy `.env.example` to `.env.production`
- Populate high-entropy cryptographically secure secrets:
  ```bash
  JWT_SECRET=$(openssl rand -hex 32)
  REFRESH_TOKEN_SECRET=$(openssl rand -hex 32)
  DB_PASSWORD=$(openssl rand -hex 24)
  REDIS_PASSWORD=$(openssl rand -hex 24)
  PAYMENT_GATEWAY_WEBHOOK_SECRET=$(openssl rand -hex 32)
  BACKUP_PASSPHRASE=$(openssl rand -hex 32)
  ```

## 3. Automated Backup Procedure (`scripts/backup.sh`)
The automated backup job executes nightly via cron:
1. Performs consistent snapshot dump via `pg_dump`.
2. Encrypts plaintext dump using OpenSSL AES-256-CBC with PBKDF2 salt derivation.
3. Computes SHA-256 checksum stored in `.sha256` digest file.
4. Securely removes temporary plaintext SQL files.

Execution:
```bash
bash scripts/backup.sh
```

## 4. Disaster Recovery & Restoration Drill (`scripts/restore.sh`)
Verification drill to ensure recovery within < 5 minutes Recovery Time Objective (RTO):
1. Verifies SHA-256 checksum integrity against digest.
2. Decrypts archive with recovery passphrase.
3. Restores schema, constraints, triggers, and data into target database.
4. Sanitizes decrypted temporary artifacts.

Execution:
```bash
bash scripts/restore.sh /var/backups/insurecore/db_insurecore_db_20261126_220000.sql.enc
```
