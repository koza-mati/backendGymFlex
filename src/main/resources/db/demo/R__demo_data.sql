-- Dane demonstracyjne - ladowane tylko w profilu "local"
-- (spring.flyway.locations w application.properties).
-- Daty liczone sa wzgledem dnia uruchomienia migracji. Aby je odswiezyc,
-- trzeba postawic baze od nowa (DROP DATABASE / CREATE DATABASE).
--
-- Konta (haslo w nawiasie):
--   admin@gymflex.local   ADMIN   (Admin123!)
--   tomasz@gymflex.local  TRAINER (Trener123!)
--   anna@gymflex.local    TRAINER (Trener123!)
--   kasia, piotr, ewa, marek, ola @gymflex.local  CLIENT z waznym karnetem (Klient123!)
--   jan@gymflex.local     CLIENT, karnet wygasl 3 dni temu (Klient123!)
--
-- Scenariusze:
--   T1: ola -> Joga jutro (ostatnie wolne miejsce), piotr -> Pilates (brak miejsc),
--       jan -> dowolne zajecia (brak aktywnego karnetu)
--   T4: tomasz -> "Spinning (trwa)" (zajecia trwaja teraz),
--       anna -> "Joga poranna" (zaczela sie 3 h temu)
--   Raport oblozenia: Joga 80%, Pilates 100%, Crossfit 16.7%, Zumba 0%, Stretching 10%
--   Najaktywniejsi: kasia 6, piotr 4, ewa 3 (marek 2 - za malo,
--       jan 3 - wygasly karnet, odpada w podzapytaniu)
--   Raport trenerow: tomasz 5 zajec w 30 dniach (anna 3 - za malo)

DO $demo$
DECLARE
    v_admin  BIGINT;
    v_tomasz BIGINT;
    v_anna   BIGINT;
    v_kasia  BIGINT;
    v_piotr  BIGINT;
    v_ewa    BIGINT;
    v_marek  BIGINT;
    v_ola    BIGINT;
    v_jan    BIGINT;
    v_month  BIGINT;
    v_quart  BIGINT;
    v_year   BIGINT;
    v_m      BIGINT;
    p1 BIGINT; p2 BIGINT; p3 BIGINT; p4 BIGINT;
    p5 BIGINT; p6 BIGINT; p7 BIGINT; p8 BIGINT;
    c_now BIGINT; c_morning BIGINT;
    f_joga BIGINT; f_pilates BIGINT; f_crossfit BIGINT; f_zumba BIGINT; f_stretch BIGINT;
    c_admin_hash  CONSTANT TEXT := '$2a$10$3P5vpdHAVdAwJ5QkbVZocu6hnV8OZsUqY6JAsuNs3b0wAPbL9ysli';
    c_trener_hash CONSTANT TEXT := '$2a$10$JSD8Rc6t0ywwv4dDVs5u/uUipXHf8WPY4I1qiQXcstgyBDOY95oLS';
    c_klient_hash CONSTANT TEXT := '$2a$10$3wMPKPbm7C9G34zBcXFtLuZq7O/b6AtryK21z1g7pivnZF6MHk69K';
BEGIN
    IF EXISTS (SELECT 1 FROM users WHERE email = 'tomasz@gymflex.local') THEN
        RAISE NOTICE 'Dane demo juz istnieja - pomijam';
        RETURN;
    END IF;

    -- Uzytkownicy
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Gym', 'Administrator', 'admin@gymflex.local', c_admin_hash, 'ADMIN')
    ON CONFLICT (email) DO NOTHING;
    SELECT id INTO v_admin FROM users WHERE email = 'admin@gymflex.local';

    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Tomasz', 'Nowak', 'tomasz@gymflex.local', c_trener_hash, 'TRAINER') RETURNING id INTO v_tomasz;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Anna', 'Wiśniewska', 'anna@gymflex.local', c_trener_hash, 'TRAINER') RETURNING id INTO v_anna;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Katarzyna', 'Kowalska', 'kasia@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_kasia;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Piotr', 'Zieliński', 'piotr@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_piotr;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Ewa', 'Lewandowska', 'ewa@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_ewa;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Marek', 'Wójcik', 'marek@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_marek;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Aleksandra', 'Kamińska', 'ola@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_ola;
    INSERT INTO users (first_name, last_name, email, password_hash, role)
    VALUES ('Jan', 'Dąbrowski', 'jan@gymflex.local', c_klient_hash, 'CLIENT') RETURNING id INTO v_jan;

    -- Typy karnetow
    INSERT INTO membership_types (name, price, duration_days)
    VALUES ('Miesięczny', 149.00, 30) RETURNING id INTO v_month;
    INSERT INTO membership_types (name, price, duration_days)
    VALUES ('Kwartalny', 399.00, 90) RETURNING id INTO v_quart;
    INSERT INTO membership_types (name, price, duration_days)
    VALUES ('Roczny', 1299.00, 365) RETURNING id INTO v_year;

    -- Karnety z platnosciami (end_date = start_date + duration_days - 1, amount = cena z dnia zakupu)
    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_kasia, v_year, CURRENT_DATE - 100, CURRENT_DATE - 100 + 364) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 1299.00, 'CARD', 'PAID', CURRENT_DATE - 100 + TIME '09:12');

    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_piotr, v_month, CURRENT_DATE - 10, CURRENT_DATE - 10 + 29) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 149.00, 'CASH', 'PAID', CURRENT_DATE - 10 + TIME '17:40');

    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_ewa, v_quart, CURRENT_DATE - 40, CURRENT_DATE - 40 + 89) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 399.00, 'TRANSFER', 'PAID', CURRENT_DATE - 40 + TIME '12:05');

    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_marek, v_month, CURRENT_DATE - 25, CURRENT_DATE - 25 + 29) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 149.00, 'CARD', 'PAID', CURRENT_DATE - 25 + TIME '19:30');

    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_ola, v_month, CURRENT_DATE - 5, CURRENT_DATE - 5 + 29) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 149.00, 'CARD', 'PAID', CURRENT_DATE - 5 + TIME '08:50');

    INSERT INTO membership (user_id, membership_type_id, start_date, end_date)
    VALUES (v_jan, v_month, CURRENT_DATE - 32, CURRENT_DATE - 32 + 29) RETURNING id INTO v_m;
    INSERT INTO payments (membership_id, amount, method, status, paid_at)
    VALUES (v_m, 149.00, 'CASH', 'PAID', CURRENT_DATE - 32 + TIME '16:15');

    -- Zajecia z ostatnich 30 dni (tomasz: 5, anna: 3)
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Spinning', 10, CURRENT_DATE - 2 + TIME '18:00', CURRENT_DATE - 2 + TIME '19:00') RETURNING id INTO p1;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Crossfit', 12, CURRENT_DATE - 5 + TIME '18:00', CURRENT_DATE - 5 + TIME '19:00') RETURNING id INTO p2;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Joga', 5, CURRENT_DATE - 8 + TIME '17:00', CURRENT_DATE - 8 + TIME '18:00') RETURNING id INTO p3;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Spinning', 10, CURRENT_DATE - 12 + TIME '18:00', CURRENT_DATE - 12 + TIME '19:00') RETURNING id INTO p4;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Pilates', 3, CURRENT_DATE - 15 + TIME '10:00', CURRENT_DATE - 15 + TIME '11:00') RETURNING id INTO p5;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Crossfit', 12, CURRENT_DATE - 19 + TIME '18:00', CURRENT_DATE - 19 + TIME '19:00') RETURNING id INTO p6;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Joga', 5, CURRENT_DATE - 22 + TIME '17:00', CURRENT_DATE - 22 + TIME '18:00') RETURNING id INTO p7;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Spinning', 10, CURRENT_DATE - 26 + TIME '18:00', CURRENT_DATE - 26 + TIME '19:00') RETURNING id INTO p8;

    INSERT INTO reservations (user_id, class_id, status) VALUES
        -- kasia: 6 obecnosci
        (v_kasia, p1, 'ATTENDED'), (v_kasia, p2, 'ATTENDED'), (v_kasia, p3, 'ATTENDED'),
        (v_kasia, p4, 'ATTENDED'), (v_kasia, p6, 'ATTENDED'), (v_kasia, p8, 'ATTENDED'),
        -- piotr: 4 obecnosci, 1 nieobecnosc
        (v_piotr, p1, 'ATTENDED'), (v_piotr, p4, 'ATTENDED'), (v_piotr, p5, 'ATTENDED'),
        (v_piotr, p7, 'ATTENDED'), (v_piotr, p2, 'NO_SHOW'),
        -- ewa: 3 obecnosci
        (v_ewa, p2, 'ATTENDED'), (v_ewa, p3, 'ATTENDED'), (v_ewa, p6, 'ATTENDED'),
        -- marek: 2 obecnosci, 1 nieobecnosc, 1 wypisanie
        (v_marek, p1, 'ATTENDED'), (v_marek, p5, 'ATTENDED'), (v_marek, p4, 'NO_SHOW'),
        (v_marek, p6, 'CANCELLED'),
        -- ola: 1 obecnosc
        (v_ola, p1, 'ATTENDED'),
        -- jan: 3 obecnosci, ale karnet juz wygasl
        (v_jan, p6, 'ATTENDED'), (v_jan, p7, 'ATTENDED'), (v_jan, p8, 'ATTENDED');

    -- Zajecia rozpoczete - do oznaczania obecnosci (T4)
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Spinning (trwa)', 10,
            date_trunc('minute', now()) - INTERVAL '15 minutes',
            date_trunc('minute', now()) + INTERVAL '45 minutes') RETURNING id INTO c_now;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Joga poranna', 8,
            date_trunc('minute', now()) - INTERVAL '3 hours',
            date_trunc('minute', now()) - INTERVAL '2 hours') RETURNING id INTO c_morning;

    INSERT INTO reservations (user_id, class_id) VALUES
        (v_kasia, c_now), (v_piotr, c_now), (v_marek, c_now),
        (v_ewa, c_morning), (v_ola, c_morning);

    -- Zajecia przyszle - raport oblozenia i zapisy (T1, T3)
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Joga', 5, CURRENT_DATE + 1 + TIME '17:00', CURRENT_DATE + 1 + TIME '18:00') RETURNING id INTO f_joga;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Pilates', 3, CURRENT_DATE + 2 + TIME '10:00', CURRENT_DATE + 2 + TIME '11:00') RETURNING id INTO f_pilates;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Crossfit', 12, CURRENT_DATE + 3 + TIME '18:00', CURRENT_DATE + 3 + TIME '19:00') RETURNING id INTO f_crossfit;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_tomasz, 'Zumba', 15, CURRENT_DATE + 4 + TIME '19:00', CURRENT_DATE + 4 + TIME '20:00') RETURNING id INTO f_zumba;
    INSERT INTO fitness_classes (trainer_id, title, max_capacity, start_time, end_time)
    VALUES (v_anna, 'Stretching', 10, CURRENT_DATE + 6 + TIME '09:00', CURRENT_DATE + 6 + TIME '10:00') RETURNING id INTO f_stretch;

    INSERT INTO reservations (user_id, class_id) VALUES
        -- Joga: 4/5 = 80%
        (v_kasia, f_joga), (v_piotr, f_joga), (v_ewa, f_joga), (v_marek, f_joga),
        -- Pilates: 3/3 = 100%
        (v_kasia, f_pilates), (v_ewa, f_pilates), (v_ola, f_pilates),
        -- Crossfit: 2/12
        (v_piotr, f_crossfit), (v_marek, f_crossfit),
        -- Stretching: 1/10
        (v_ewa, f_stretch);
END
$demo$;
