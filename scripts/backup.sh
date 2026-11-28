#!/usr/bin/env bash
# ============================================================
# InsureCore Encrypted Automated Database Backup Script
# Assessment 14 - Disaster Recovery & Backup Drills
# ============================================================

set -euo pipefail

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="${BACKUP_DIR:-/var/backups/insurecore}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-insurecore_db}"
DB_USER="${DB_USER:-insurecore_user}"
ENCRYPTION_KEY="${BACKUP_PASSPHRASE:-insurecore_dr_passphrase_2026}"

mkdir -p "$BACKUP_DIR"
RAW_DUMP="$BACKUP_DIR/db_${DB_NAME}_${TIMESTAMP}.sql"
ENCRYPTED_ARCHIVE="$BACKUP_DIR/db_${DB_NAME}_${TIMESTAMP}.sql.enc"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting PostgreSQL dump for $DB_NAME..."
PGPASSWORD="${DB_PASSWORD:-insurecore_secure_pass}" pg_dump \
  -h "$DB_HOST" \
  -p "$DB_PORT" \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --format=plain \
  --no-owner \
  --no-privileges \
  > "$RAW_DUMP"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Encrypting backup with OpenSSL AES-256-CBC..."
openssl enc -aes-256-cbc -salt -pbkdf2 \
  -in "$RAW_DUMP" \
  -out "$ENCRYPTED_ARCHIVE" \
  -pass "pass:$ENCRYPTION_KEY"

# Compute SHA-256 Checksum for verification drill
sha256sum "$ENCRYPTED_ARCHIVE" > "$ENCRYPTED_ARCHIVE.sha256"

# Securely wipe raw plaintext dump
rm -f "$RAW_DUMP"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup complete: $ENCRYPTED_ARCHIVE"
echo "Checksum: $(cat "$ENCRYPTED_ARCHIVE.sha256")"
