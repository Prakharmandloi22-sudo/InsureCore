#!/usr/bin/env bash
# ============================================================
# InsureCore Decryption & Database Restore Drill Script
# Assessment 14 - Recovery Verification
# ============================================================

set -euo pipefail

if [ "$#" -lt 1 ]; then
    echo "Usage: $0 <path_to_encrypted_backup_file.enc>"
    exit 1
fi

ENCRYPTED_ARCHIVE="$1"
CHECKSUM_FILE="$ENCRYPTED_ARCHIVE.sha256"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-insurecore_db}"
DB_USER="${DB_USER:-insurecore_user}"
ENCRYPTION_KEY="${BACKUP_PASSPHRASE:-insurecore_dr_passphrase_2026}"
RESTORE_TARGET="/tmp/restore_dump_$$.sql"

echo "[1/4] Verifying SHA-256 Checksum integrity..."
if [ -f "$CHECKSUM_FILE" ]; then
    sha256sum -c "$CHECKSUM_FILE"
    echo "Checksum matches verified state."
else
    echo "Warning: Checksum file not found, proceeding with caution."
fi

echo "[2/4] Decrypting database archive..."
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in "$ENCRYPTED_ARCHIVE" \
  -out "$RESTORE_TARGET" \
  -pass "pass:$ENCRYPTION_KEY"

echo "[3/4] Restoring schema and records into $DB_NAME..."
PGPASSWORD="${DB_PASSWORD:-insurecore_secure_pass}" psql \
  -h "$DB_HOST" \
  -p "$DB_PORT" \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  -f "$RESTORE_TARGET"

echo "[4/4] Sanitizing temporary files..."
rm -f "$RESTORE_TARGET"

echo "[SUCCESS] Disaster Recovery Drill successfully restored $DB_NAME."
