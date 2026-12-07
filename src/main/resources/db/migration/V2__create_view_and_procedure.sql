-- Raport obłożenia nadchodzących zajęć (WB.04)
CREATE OR REPLACE VIEW v_class_occupancy AS
SELECT fc.id                                   AS class_id,
       fc.title,
       fc.start_time,
       u.first_name || ' ' || u.last_name      AS trainer,
       fc.max_capacity,
       COUNT(r.id)                             AS booked,
       ROUND(100.0 * COUNT(r.id) / fc.max_capacity, 1) AS occupancy_pct
FROM fitness_classes fc
JOIN users u
     ON u.id = fc.trainer_id
LEFT JOIN reservations r
     ON r.class_id = fc.id AND r.status = 'CONFIRMED'
WHERE fc.is_active
  AND fc.start_time > now()
GROUP BY fc.id, fc.title, fc.start_time,
         u.first_name, u.last_name, fc.max_capacity;

-- Odwołanie zajęć przez administratora (wykonuje się atomowo)
CREATE OR REPLACE PROCEDURE cancel_class(p_class_id BIGINT, p_admin_id BIGINT)
LANGUAGE plpgsql
AS $$
DECLARE
    v_cancelled INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users
                   WHERE id = p_admin_id AND role = 'ADMIN' AND is_active) THEN
        RAISE EXCEPTION 'Użytkownik % nie jest administratorem', p_admin_id;
    END IF;

    UPDATE fitness_classes
    SET is_active = FALSE,
        updated_at = now()
    WHERE id = p_class_id
      AND is_active;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Zajęcia % nie istnieją lub są już anulowane', p_class_id;
    END IF;

    UPDATE reservations
    SET status = 'CANCELLED',
        updated_at = now()
    WHERE class_id = p_class_id
      AND status = 'CONFIRMED';

    GET DIAGNOSTICS v_cancelled = ROW_COUNT;

    INSERT INTO audit_logs (user_id, action, entity_name, entity_id, details)
    VALUES (p_admin_id, 'CLASS_CANCELLED', 'FITNESS_CLASSES', p_class_id,
            format('Anulowano rezerwacji: %s', v_cancelled));
END;
$$;
