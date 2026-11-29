-- Jedna aktywna rezerwacja klienta na dane zajęcia
-- (anulowana rezerwacja nie blokuje ponownego zapisu)
CREATE UNIQUE INDEX uq_reservation_active
    ON reservations (user_id, class_id) WHERE status <> 'CANCELLED';

-- Indeksy pod najczęstsze zapytania (WNF.05, WNF.07, WNF.09)
CREATE INDEX idx_reservations_class_status ON reservations (class_id, status);
CREATE INDEX idx_membership_user_end       ON membership (user_id, end_date);
CREATE INDEX idx_classes_start             ON fitness_classes (start_time) WHERE is_active;
CREATE INDEX idx_classes_trainer           ON fitness_classes (trainer_id);
