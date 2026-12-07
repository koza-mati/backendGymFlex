-- Komunikaty triggerów z V4 po polsku, jak reszta komunikatów w aplikacji.
-- V4 zostaje bez zmian (Flyway pilnuje sum kontrolnych), więc podmieniamy tylko treść funkcji;
-- same triggery z V4 wskazują na te funkcje po nazwie i nie trzeba ich tworzyć od nowa.

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Dziennika zdarzeń (audit_logs) nie można zmieniać ani usuwać';
END;
$$;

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
            RAISE EXCEPTION 'Karnet % musi mieć dokładnie jedną płatność', membership_key;
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;
