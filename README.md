# GymFlex

GymFlex is a web system for small and medium fitness clubs: membership sales and group class reservations. It consists of a Spring Boot REST API with a PostgreSQL database and a React + Tailwind web application.

## Requirements

- Java 17 or newer (tested on 25)
- PostgreSQL 15 or newer (tested on 18)
- Node.js 20 or newer and npm – only needed to change the frontend

Maven does not need to be installed; use the included wrapper (`./mvnw`, on Windows `mvnw.cmd`).

## Quick start (local)

1. Create an empty database:
   ```sh
   psql -U postgres -h localhost -c "CREATE DATABASE gymflex_db ENCODING 'UTF8' TEMPLATE template0;"
   ```
   Alternatively run `docker compose up -d db`, which starts PostgreSQL with the database already created.
2. Copy `src/main/resources/application-local.properties.example` to `src/main/resources/application-local.properties` (ignored by Git) and set your PostgreSQL password in `spring.datasource.password`.
3. Start the backend with the `local` profile:
   ```sh
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
   ```
   In IntelliJ: run `BackendGymFlexApplication` with *Active profiles* set to `local`.
4. Open:
   - `http://localhost:8081` – web application (built bundle served by the backend),
   - `http://localhost:8081/swagger-ui.html` – API documentation (Swagger / OpenAPI).

## Database

The schema is created by **Flyway** migrations in `src/main/resources/db/migration`; Hibernate only validates the entities against it (`ddl-auto=validate`).

| Migration | Contents |
| --- | --- |
| `V1__create_tables.sql` | 7 tables with `NOT NULL`, `UNIQUE`, `CHECK`, foreign keys and audit fields (`created_at`, `updated_at`, `is_active`) |
| `V2__create_view_and_procedure.sql` | `v_class_occupancy` view (occupancy report) and `cancel_class` procedure |
| `V3__create_indexes.sql` | partial unique index `uq_reservation_active` and indexes for the most frequent queries |
| `V4__create_triggers.sql` | append-only `audit_logs`, every membership has exactly one payment (deferred check) |

### Demo data

With the `local` profile Flyway also runs `src/main/resources/db/demo/R__demo_data.sql`. Dates are relative to the day the database was created. To refresh them, drop and recreate `gymflex_db` and restart the application.

| Account | Role | Password |
| --- | --- | --- |
| `admin@gymflex.local` | ADMIN | `Admin123!` |
| `tomasz@gymflex.local`, `anna@gymflex.local` | TRAINER | `Trener123!` |
| `kasia`, `piotr`, `ewa`, `marek`, `ola` `@gymflex.local` | CLIENT, valid membership | `Klient123!` |
| `jan@gymflex.local` | CLIENT, membership expired | `Klient123!` |

Prepared scenarios:
- **Reservation (T1):** `ola` – last free spot on tomorrow's Joga; `piotr` – Pilates is full (409); `jan` – no active membership (409).
- **Attendance (T4):** `tomasz` – "Spinning (trwa)" is in progress; `anna` – "Joga poranna" started 3 hours ago.
- **Occupancy report:** classes at 100%, 80%, 16.7%, 10% and 0%.
- **Most active clients:** 3 clients meet the criteria; `marek` has too few visits and `jan` has an expired membership.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | database connection (default `jdbc:postgresql://localhost:5432/gymflex_db`, user `postgres`) |
| `JWT_SECRET` | JWT signing key, at least 32 bytes |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | administrator created on startup if it does not exist |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH`, `MAIL_SMTP_STARTTLS` | SMTP server for class cancellation e-mails (default `localhost:1025`) |

The `local` profile provides development values for all of them in `application-local.properties`. In any shared environment set them as environment variables. Never commit real secrets.

## API

Authenticated requests use `Authorization: Bearer <JWT>` (obtained from `/api/auth/login` or `/api/auth/register`). Every authenticated response contains a refreshed token in the `X-Auth-Token` header, so the 60-minute expiry works as an idle timeout.

| Role | Endpoints |
| --- | --- |
| Guest | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/classes`, `GET /api/membership-types` |
| Client | `POST /api/memberships/purchase`, `GET /api/memberships/mine`, `POST /api/reservations`, `GET /api/reservations/mine`, `DELETE /api/reservations/{id}`, `GET /api/payments/mine` |
| Trainer | `GET /api/classes/mine`, `GET /api/classes/{id}/participants`, `PUT /api/classes/{id}/reservations/{reservationId}/attendance` |
| Admin | `POST/PUT /api/classes`, `POST /api/classes/{id}/cancel`, `GET /api/classes/occupancy?sort=occupancy`, `GET /api/memberships?userId=`, `POST/PUT/DELETE /api/membership-types`, `POST /api/users`, `GET /api/users/admin`, `GET /api/users/trainers`, `DELETE /api/users/{id}`, `GET /api/users/report/most-active`, `GET /api/payments`, `PATCH /api/payments/{id}/status`, `GET /api/audit-logs` |

Error responses have the form `{"message": "..."}`:

| Status | Meaning |
| --- | --- |
| 400 | invalid request data (validation) |
| 401 | missing or invalid token, wrong credentials |
| 403 | the role does not allow the operation |
| 404 | resource not found |
| 409 | business rule violated (no free spots, no active membership, already booked, e-mail taken) |

### Transactions

| | Operation | Implementation |
| --- | --- | --- |
| T1 | Class reservation | `ReservationService.createReservation` – class row locked with `SELECT ... FOR UPDATE`, active paid membership, capacity check, audit log |
| T2 | Membership purchase | `MembershipService.purchaseMembership` – start the day after the last paid membership ends, price at the time of purchase, simulated `PAID` payment, audit log |
| T3 | Cancel reservation | `ReservationService.cancelReservation` – own `CONFIRMED` reservation, before the class starts |
| T4 | Attendance | `FitnessClassService.markAttendance` – only the class trainer, after the class has started, `ATTENDED` / `NO_SHOW` |
| – | Class cancellation | `FitnessClassService.cancelClass` → `cancel_class` procedure, e-mail to participants after commit |

## Tests

```sh
./mvnw test
```

Unit tests (JUnit 5 + Mockito) cover the business rules of T1, T2 and T4 and do not need a database.

### End-to-end tests

Playwright tests in `e2e/` click through the app on the demo data: login of every role, membership purchase, reservation, full class, cancellation, attendance, cancelling a class and the admin report. They change data, so run them on a **separate database** and a second app instance (port 8082), not on `gymflex_db`.

1. Build the frontend so the app serves the current UI: `cd frontend && npm run build`.
2. Create an empty database (drop it first if it exists, so the demo dates are fresh):

   ```sh
   psql -U postgres -c "DROP DATABASE IF EXISTS gymflex_e2e" -c "CREATE DATABASE gymflex_e2e"
   ```

3. Start the app on that database with the `local` profile (Flyway loads the demo data):

   ```powershell
   $env:DB_URL = "jdbc:postgresql://localhost:5432/gymflex_e2e"
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local" "-Dspring-boot.run.arguments=--server.port=8082"
   ```

4. In another terminal:

   ```sh
   cd e2e
   npm install
   npx playwright install chromium   # once
   npm test                          # HTML report: npm run report
   ```

`E2E_BASE_URL` changes the address (default `http://localhost:8082`; e.g. `http://localhost:5173` for the Vite dev server). `E2E_CHROMIUM_PATH` points to an already installed Chromium instead of the one from `playwright install`. Before running the tests again, recreate `gymflex_e2e` and restart the app.

## Frontend

```sh
cd frontend
npm install
npm run dev      # http://localhost:5173, /api is proxied to http://localhost:8081
npm run build    # writes the bundle to src/main/resources/static
```

After `npm run build`, delete files in `src/main/resources/static/assets` that `index.html` no longer references.
