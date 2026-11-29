CREATE TABLE users (
    id            BIGSERIAL    PRIMARY KEY,
    first_name    VARCHAR(50)  NOT NULL,
    last_name     VARCHAR(50)  NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(60)  NOT NULL,
    role          VARCHAR(10)  NOT NULL
                  CHECK (role IN ('CLIENT', 'TRAINER', 'ADMIN')),
    created_at    TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at    TIMESTAMP    NOT NULL DEFAULT now(),
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE membership_types (
    id            BIGSERIAL    PRIMARY KEY,
    name          VARCHAR(50)  NOT NULL UNIQUE,
    price         NUMERIC(8,2) NOT NULL CHECK (price >= 0),
    duration_days INT          NOT NULL CHECK (duration_days > 0),
    created_at    TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at    TIMESTAMP    NOT NULL DEFAULT now(),
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE membership (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            BIGINT    NOT NULL REFERENCES users(id),
    membership_type_id BIGINT    NOT NULL REFERENCES membership_types(id),
    start_date         DATE      NOT NULL,
    end_date           DATE      NOT NULL,
    created_at         TIMESTAMP NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP NOT NULL DEFAULT now(),
    is_active          BOOLEAN   NOT NULL DEFAULT TRUE,
    CHECK (end_date >= start_date)
);

CREATE TABLE payments (
    id            BIGSERIAL    PRIMARY KEY,
    membership_id BIGINT       NOT NULL UNIQUE REFERENCES membership(id),
    amount        NUMERIC(8,2) NOT NULL CHECK (amount >= 0),
    method        VARCHAR(10)  NOT NULL
                  CHECK (method IN ('CARD', 'CASH', 'TRANSFER')),
    status        VARCHAR(10)  NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    paid_at       TIMESTAMP,
    created_at    TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at    TIMESTAMP    NOT NULL DEFAULT now(),
    CHECK (status <> 'PAID' OR paid_at IS NOT NULL)
);

CREATE TABLE fitness_classes (
    id           BIGSERIAL    PRIMARY KEY,
    trainer_id   BIGINT       NOT NULL REFERENCES users(id),
    title        VARCHAR(100) NOT NULL,
    max_capacity INT          NOT NULL CHECK (max_capacity > 0),
    start_time   TIMESTAMP    NOT NULL,
    end_time     TIMESTAMP    NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at   TIMESTAMP    NOT NULL DEFAULT now(),
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    CHECK (end_time > start_time)
);

CREATE TABLE reservations (
    id         BIGSERIAL   PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users(id),
    class_id   BIGINT      NOT NULL REFERENCES fitness_classes(id),
    status     VARCHAR(10) NOT NULL DEFAULT 'CONFIRMED'
               CHECK (status IN ('CONFIRMED', 'CANCELLED', 'ATTENDED', 'NO_SHOW')),
    created_at TIMESTAMP   NOT NULL DEFAULT now(),
    updated_at TIMESTAMP   NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
    id          BIGSERIAL   PRIMARY KEY,
    user_id     BIGINT      REFERENCES users(id),
    action      VARCHAR(50) NOT NULL,
    entity_name VARCHAR(50) NOT NULL,
    entity_id   BIGINT,
    details     TEXT,
    created_at  TIMESTAMP   NOT NULL DEFAULT now()
);
