# GymFlex

System dla małego lub średniego klubu fitness: sprzedaż karnetów i zapisy na zajęcia grupowe. Backend to REST API w Spring Boot z bazą PostgreSQL, frontend to aplikacja w React + Tailwind, którą backend serwuje po buildzie.

## Czego potrzeba

- Java 17+ (sprawdzane na 25)
- PostgreSQL 15+ (sprawdzane na 18)
- Node.js 20+ z npm – tylko jeśli zmieniasz frontend albo puszczasz testy e2e

Mavena nie trzeba instalować, w repo jest wrapper (`./mvnw`, na Windowsie `mvnw.cmd`).

## Uruchomienie lokalne

1. Załóż pustą bazę:
   ```sh
   psql -U postgres -h localhost -c "CREATE DATABASE gymflex_db ENCODING 'UTF8' TEMPLATE template0;"
   ```
   Można też odpalić `docker compose up -d db` – kontener ma już bazę `gymflex_db`.
2. Skopiuj `src/main/resources/application-local.properties.example` do `application-local.properties` w tym samym katalogu i wpisz hasło do Postgresa w `spring.datasource.password`. Ten plik jest w `.gitignore`.
3. Uruchom backend z profilem `local`:
   ```sh
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
   ```
   W IntelliJ: konfiguracja `BackendGymFlexApplication`, *Active profiles* = `local`.
   Zapytania SQL w logach włącza dodatkowy profil `debug` (`-Dspring-boot.run.profiles=local,debug`, w IntelliJ `local,debug`). Domyślnie są wyłączone, bo przy wielu żądaniach naraz wyraźnie spowalniają aplikację.
4. Aplikacja jest pod `http://localhost:8081`, dokumentacja API (Swagger) pod `http://localhost:8081/swagger-ui.html`.

## Baza danych

Schemat zakłada Flyway z migracji w `src/main/resources/db/migration`. Hibernate niczego nie tworzy, tylko sprawdza encje ze schematem (`ddl-auto=validate`).

| Migracja | Co zawiera |
| --- | --- |
| `V1__create_tables.sql` | 7 tabel z `NOT NULL`, `UNIQUE`, `CHECK`, kluczami obcymi i polami `created_at`, `updated_at`, `is_active` |
| `V2__create_view_and_procedure.sql` | widok `v_class_occupancy` (raport obłożenia) i procedura `cancel_class` |
| `V3__create_indexes.sql` | częściowy indeks unikalny `uq_reservation_active` i indeksy pod najczęstsze zapytania |
| `V4__create_triggers.sql` | `audit_logs` tylko do dopisywania, każdy karnet ma dokładnie jedną płatność (sprawdzane na końcu transakcji) |
| `V5__translate_trigger_messages.sql` | polskie komunikaty błędów triggerów z V4 |

### Dane demo

Przy profilu `local` Flyway wgrywa też `src/main/resources/db/demo/R__demo_data.sql`. Daty liczą się od momentu założenia bazy, więc po kilku dniach warto ją usunąć, założyć od nowa i zrestartować aplikację.

| Konto | Rola | Hasło |
| --- | --- | --- |
| `admin@gymflex.local` | ADMIN | `Admin123!` |
| `tomasz@gymflex.local`, `anna@gymflex.local` | TRAINER | `Trener123!` |
| `kasia@gymflex.local`, `piotr@gymflex.local`, `ewa@gymflex.local`, `marek@gymflex.local`, `ola@gymflex.local` | CLIENT z ważnym karnetem | `Klient123!` |
| `jan@gymflex.local` | CLIENT z wygasłym karnetem | `Klient123!` |

Przygotowane przypadki:
- **Zapis (T1):** `ola` – ostatnie wolne miejsce na jutrzejszej Jodze; `piotr` – Pilates jest pełny (409); `jan` – brak ważnego karnetu (409).
- **Obecność (T4):** `tomasz` – „Spinning (trwa)” właśnie się odbywa; `anna` – „Joga poranna” zaczęła się 3 godziny temu.
- **Raport obłożenia:** zajęcia zapełnione w 100%, 80%, 16,7%, 10% i 0%.
- **Najaktywniejsi klienci:** warunki spełnia 3 klientów; `marek` ma za mało wizyt, a `jan` nieważny karnet.

## Konfiguracja

| Zmienna | Do czego |
| --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | połączenie z bazą (domyślnie `jdbc:postgresql://localhost:5432/gymflex_db`, użytkownik `postgres`) |
| `JWT_SECRET` | klucz do podpisywania tokenów, min. 32 bajty |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | konto administratora zakładane przy starcie, jeśli jeszcze go nie ma |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH`, `MAIL_SMTP_STARTTLS` | serwer SMTP do maili o odwołanych zajęciach (domyślnie `localhost:1025`) |
| `MAIL_FROM` | nadawca maili (domyślnie `GymFlex <no-reply@gymflex.local>`) |

Profil `local` bierze wartości deweloperskie z `application-local.properties`. Poza własnym komputerem ustawiaj je przez zmienne środowiskowe. Prawdziwych haseł i kluczy nie commitujemy.

## API

Zalogowane żądania wysyłają nagłówek `Authorization: Bearer <token>`. Token zwracają `/api/auth/login` i `/api/auth/register`. Każda odpowiedź dla zalogowanego użytkownika ma w nagłówku `X-Auth-Token` nowy token, więc 60 minut liczy się od ostatniej aktywności, a nie od logowania.

| Rola | Endpointy |
| --- | --- |
| Gość | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/classes`, `GET /api/membership-types` |
| Klient | `POST /api/memberships/purchase`, `GET /api/memberships/mine`, `POST /api/reservations`, `GET /api/reservations/mine`, `DELETE /api/reservations/{id}`, `GET /api/payments/mine` |
| Trener | `GET /api/classes/mine`, `GET /api/classes/{id}/participants`, `PUT /api/classes/{id}/reservations/{reservationId}/attendance` |
| Admin | `POST/PUT /api/classes`, `POST /api/classes/{id}/cancel`, `GET /api/classes/occupancy?sort=occupancy`, `GET /api/memberships?userId=`, `POST/PUT/DELETE /api/membership-types`, `POST /api/users`, `GET /api/users/admin`, `GET /api/users/trainers`, `DELETE /api/users/{id}`, `GET /api/users/report/most-active`, `GET /api/payments`, `PATCH /api/payments/{id}/status`, `GET /api/audit-logs` |

Błędy wracają jako `{"message": "..."}`:

| Status | Kiedy |
| --- | --- |
| 400 | niepoprawne dane w żądaniu |
| 401 | brak tokenu, nieważny token albo złe dane logowania |
| 403 | rola nie pozwala na tę operację |
| 404 | nie ma takiego zasobu |
| 409 | złamana reguła biznesowa (brak miejsc, brak karnetu, już zapisany, zajęty e-mail) |

### Transakcje

| | Operacja | Gdzie i jak |
| --- | --- | --- |
| T1 | Zapis na zajęcia | `ReservationService.createReservation` – blokada wiersza zajęć (`SELECT ... FOR UPDATE`), ważny i opłacony karnet, limit miejsc, wpis w dzienniku |
| T2 | Zakup karnetu | `MembershipService.purchaseMembership` – start dzień po końcu ostatniego opłaconego karnetu, cena z chwili zakupu, płatność od razu `PAID` (symulacja), wpis w dzienniku |
| T3 | Wypis z zajęć | `ReservationService.cancelReservation` – tylko własna rezerwacja `CONFIRMED` i tylko przed zajęciami |
| T4 | Obecność | `FitnessClassService.markAttendance` – tylko trener prowadzący, dopiero po rozpoczęciu zajęć, `ATTENDED` albo `NO_SHOW` |
| – | Odwołanie zajęć | `FitnessClassService.cancelClass` → procedura `cancel_class`, maile do uczestników po commicie transakcji |

## Testy

```sh
./mvnw test
```

Testy jednostkowe (JUnit 5 + Mockito) sprawdzają reguły biznesowe T1, T2 i T4 oraz walidację. Baza nie jest do nich potrzebna.

### Testy e2e

Testy Playwright w `e2e/` przeklikują aplikację na danych demo: logowanie każdej roli, zakup karnetu, zapis, pełne zajęcia, wypis, obecność, odwołanie zajęć i raport admina. Zmieniają dane, dlatego puszczamy je na **osobnej bazie** i drugiej instancji aplikacji (port 8082), nigdy na `gymflex_db`.

1. Zbuduj frontend, żeby backend serwował aktualną wersję: `cd frontend && npm run build`.
2. Załóż bazę od zera (stara jest usuwana, żeby daty demo były świeże):
   ```sh
   psql -U postgres -c "DROP DATABASE IF EXISTS gymflex_e2e" -c "CREATE DATABASE gymflex_e2e"
   ```
3. Uruchom aplikację na tej bazie z profilem `local` (Flyway wgra dane demo):
   ```powershell
   $env:DB_URL = "jdbc:postgresql://localhost:5432/gymflex_e2e"
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local" "-Dspring-boot.run.arguments=--server.port=8082"
   ```
4. W drugim terminalu:
   ```sh
   cd e2e
   npm install
   npx playwright install chromium   # tylko za pierwszym razem
   npm test                          # raport HTML: npm run report
   ```

Testy idą na zbudowany bundle serwowany przez Springa (`http://localhost:8082`), nie na serwer Vite – dlatego krok 1. Inny adres ustawisz przez `E2E_BASE_URL`. Limit to 60 s na test, a test, który nie przejdzie, jest raz ponawiany. `E2E_CHROMIUM_PATH` pozwala użyć już zainstalowanego Chromium zamiast tego z `playwright install`. Przed kolejnym przebiegiem trzeba znowu założyć `gymflex_e2e` i zrestartować aplikację.

### Testy wydajności

`e2e/perf/perf-check.js` mierzy przez REST API trzy wymagania niefunkcjonalne:
- WNF.05: 50 klientów naraz zapisuje się na 5 różnych zajęć (po 10 na zajęcia). Skrypt podaje średni czas, p95 i maksimum osobno dla pełnej odpowiedzi HTTP i dla samej transakcji na serwerze; próg to p95 < 300 ms. Czas transakcji (razem z commitem) backend zwraca w nagłówku `X-Transaction-Time-Ms`, ale tylko w profilu `local` albo `perf`.
- WNF.06: 50 klientów naraz zapisuje się na jedne zajęcia z 10 miejscami. Skrypt sprawdza, że zapisało się dokładnie 10 osób, a reszta dostała 409. Czasy są tylko informacyjne, bo zapisy na te same zajęcia czekają po kolei na blokadę wiersza.
- WNF.09: po dodaniu 500 zajęć mierzy czas raportu obłożenia (kilka powtórzeń).

Skrypt sam zakłada klientów z karnetami i zajęcia, więc puszczaj go na osobnej bazie z danymi demo, tak jak testy e2e (kroki 2–3 wyżej). Potem, przed testami e2e, załóż bazę od nowa.

```sh
cd e2e
npm run perf      # PERF_BASE_URL zmienia adres, domyślnie http://localhost:8082
```

Wynik to tabela w konsoli: wymaganie, próg, wynik, spełnione.

WNF.10 (maile po odwołaniu zajęć): uruchom Mailpit (`docker compose up -d mailpit`, podgląd http://localhost:8025) i wpisz `npm run mail` – skrypt odwołuje zajęcia z zapisanymi klientami i sprawdza, że maile doszły w ciągu 5 minut.

## Frontend

```sh
cd frontend
npm install
npm run dev      # http://localhost:5173, /api i Swagger idą przez proxy na http://localhost:8081
npm run build    # build do src/main/resources/static (stare pliki są usuwane)
npm run format   # Prettier
```
