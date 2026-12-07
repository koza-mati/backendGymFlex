# GymFlex

Aplikacja webowa dla małego lub średniego klubu fitness. Klienci kupują w niej karnety i zapisują się na zajęcia grupowe, trenerzy sprawdzają obecność, a administrator zarządza grafikiem, cennikiem i płatnościami.

## Co można zrobić

**Gość**
- przejrzeć grafik zajęć i cennik karnetów,
- założyć konto i się zalogować.

**Klient**
- kupić karnet (nowy zaczyna się dzień po końcu obecnego),
- zapisać się na zajęcia i wypisać przed ich rozpoczęciem,
- zobaczyć swoje rezerwacje, karnety i płatności.

**Trener**
- zobaczyć swoje zajęcia i listę zapisanych osób,
- oznaczyć obecność po rozpoczęciu zajęć.

**Administrator**
- dodawać, edytować i odwoływać zajęcia (zapisani dostają maila),
- zarządzać typami karnetów, użytkownikami i płatnościami,
- przeglądać raport obłożenia zajęć, ranking najaktywniejszych klientów i dziennik zdarzeń.

## Technologie

| Część | Czego używamy |
| --- | --- |
| Baza danych | PostgreSQL, migracje Flyway |
| Backend | Java 17, Spring Boot (REST API, Spring Security z JWT, JPA/Hibernate) |
| Frontend | React, Vite, Tailwind CSS |
| Testy | JUnit 5 i Mockito, Playwright (e2e) |

## Ciekawsze rozwiązania

- **Brak podwójnych zapisów i przepełnionych zajęć.** Zapis na zajęcia blokuje wiersz zajęć w bazie, więc nawet gdy kilka osób klika w tej samej chwili, ostatnie miejsce dostaje tylko jedna z nich.
- **Reguły pilnowane też przez bazę.** Klucze obce, ograniczenia `CHECK`, częściowy indeks unikalny i triggery działają niezależnie od backendu, więc błędne dane nie trafią do bazy nawet z pominięciem aplikacji.
- **Dziennik zdarzeń.** Ważne operacje (zapisy, zakupy, odwołania zajęć) są zapisywane w dzienniku, którego wpisów nie da się zmienić ani usunąć.
- **Maile po odwołaniu zajęć** wysyłane w tle, dopiero po zatwierdzeniu zmian w bazie.
- **Sesja liczona od ostatniej aktywności.** Token logowania odświeża się przy każdym żądaniu i wygasa po 60 minutach bezczynności.

## Jak uruchomić

Potrzebne są **Java 17+** i **PostgreSQL 15+**. Mavena nie trzeba instalować, bo w repo jest wrapper.

1. Załóż pustą bazę:
   ```sh
   psql -U postgres -c "CREATE DATABASE gymflex_db ENCODING 'UTF8' TEMPLATE template0;"
   ```
2. Skopiuj `src/main/resources/application-local.properties.example` jako `application-local.properties` (w tym samym folderze) i wpisz w nim hasło do Postgresa.
3. Uruchom aplikację:
   ```sh
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
   ```
   Na Windowsie: `mvnw.cmd`, a w IntelliJ wystarczy ustawić *Active profiles* na `local`.
4. Otwórz **http://localhost:8081**.

Tabele i dane przykładowe tworzą się same przy pierwszym starcie. Daty zajęć liczą się od dnia założenia bazy, więc po kilku dniach warto ją usunąć i założyć od nowa.

Opcjonalnie: żeby zobaczyć maile o odwołanych zajęciach, uruchom Mailpit (`docker compose up -d mailpit`) i otwórz http://localhost:8025.

## Konta testowe

| Rola | E-mail | Hasło |
| --- | --- | --- |
| Administrator | `admin@gymflex.local` | `Admin123!` |
| Trener | `tomasz@gymflex.local`, `anna@gymflex.local` | `Trener123!` |
| Klient z ważnym karnetem | `kasia@gymflex.local`, `piotr@gymflex.local`, `ola@gymflex.local` | `Klient123!` |
| Klient bez ważnego karnetu | `jan@gymflex.local` | `Klient123!` |

## Dokumentacja API

Gdy aplikacja działa, opis wszystkich endpointów (z możliwością wywołania ich z przeglądarki) jest pod **http://localhost:8081/swagger-ui.html**.

## Testy

```sh
./mvnw test
```

Testy jednostkowe sprawdzają reguły biznesowe i nie potrzebują bazy. Testy e2e w folderze `e2e/` przeklikują aplikację w przeglądarce. Puszczaj je na osobnej bazie, bo zmieniają dane.

## Struktura repozytorium

```
src/main/java/...          backend (kontrolery, serwisy, encje, bezpieczeństwo)
src/main/resources/db/     migracje bazy i dane przykładowe
frontend/                  kod frontendu (React)
e2e/                       testy end-to-end i skrypty wydajnościowe
```
