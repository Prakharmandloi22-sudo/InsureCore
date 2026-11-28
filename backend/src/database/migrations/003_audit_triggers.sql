-- ============================================================
-- Migration 003: Immutable Audit Log Triggers
-- Automatically track changes to Claims, Policies, and Settlements
-- ============================================================

CREATE OR REPLACE FUNCTION fn_audit_claim_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'UPDATE') THEN
        INSERT INTO audit_logs (id, entity_type, entity_id, action, actor_id, old_state, new_state, timestamp)
        VALUES (
            'audit_' || md5(random()::text || clock_timestamp()::text),
            'claim',
            NEW.id,
            'UPDATE_STATUS_' || NEW.status,
            NEW.assigned_officer_id,
            to_jsonb(OLD),
            to_jsonb(NEW),
            CURRENT_TIMESTAMP
        );
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_claim_changes ON claims;
CREATE TRIGGER trg_audit_claim_changes
AFTER UPDATE ON claims
FOR EACH ROW
EXECUTE FUNCTION fn_audit_claim_changes();
