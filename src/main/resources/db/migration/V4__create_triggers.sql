-- AUDIT_LOGS: tylko dopisywanie (blokada UPDATE i DELETE)
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$;

CREATE TRIGGER trg_audit_logs_append_only
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

-- MEMBERSHIP <-> PAYMENTS: każdy karnet ma dokładnie jedną płatność.
-- Sprawdzenie odroczone do COMMIT, bo karnet i płatność
-- zapisywane są w tej samej transakcji (T2) jedno po drugim.
CREATE OR REPLACE FUNCTION enforce_membership_payment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    membership_key BIGINT;
    checked_keys   BIGINT[];
BEGIN
    IF TG_TABLE_NAME = 'membership' THEN
        checked_keys := ARRAY[NEW.id];
    ELSIF TG_OP = 'DELETE' THEN
        checked_keys := ARRAY[OLD.membership_id];
    ELSE
        checked_keys := ARRAY[OLD.membership_id, NEW.membership_id];
    END IF;

    FOREACH membership_key IN ARRAY checked_keys LOOP
        IF membership_key IS NOT NULL
           AND EXISTS (SELECT 1 FROM membership WHERE id = membership_key)
           AND (SELECT COUNT(*) FROM payments WHERE membership_id = membership_key) <> 1 THEN
            RAISE EXCEPTION 'Every membership must have exactly one payment';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_membership_requires_payment
    AFTER INSERT ON membership
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_membership_payment();

CREATE CONSTRAINT TRIGGER trg_payment_preserves_membership
    AFTER UPDATE OR DELETE ON payments
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_membership_payment();
