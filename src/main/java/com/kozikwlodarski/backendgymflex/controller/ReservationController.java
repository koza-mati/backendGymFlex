package com.kozikwlodarski.backendgymflex.controller;

import com.kozikwlodarski.backendgymflex.dto.request.CreateReservationRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.ReservationResponseDto;
import com.kozikwlodarski.backendgymflex.service.ReservationService;
import jakarta.validation.Valid;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.Locale;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    /** Czas samej transakcji zapisu (z commitem) w milisekundach – do pomiarów wydajności (e2e/perf). */
    public static final String TRANSACTION_TIME_HEADER = "X-Transaction-Time-Ms";

    private final ReservationService reservationService;
    private final boolean exposeTransactionTime;

    public ReservationController(ReservationService reservationService, Environment environment) {
        this.reservationService = reservationService;
        // nagłówek tylko lokalnie i przy pomiarach; w zwykłym wdrożeniu nie pokazujemy szczegółów serwera
        this.exposeTransactionTime = environment.matchesProfiles("local | perf");
    }

    /**
     * T1 – zapis zalogowanego klienta na zajęcia. Szczegóły w {@link ReservationService#createReservation}.
     * W profilu local albo perf odpowiedź ma nagłówek {@value #TRANSACTION_TIME_HEADER}.
     */
    @PostMapping
    public ResponseEntity<ReservationResponseDto> createReservation(@Valid @RequestBody CreateReservationRequestDto requestDto, Principal principal) {
        long started = System.nanoTime();
        // metoda serwisu jest @Transactional, więc wywołanie przez proxy wraca dopiero po commicie
        ReservationResponseDto response = reservationService.createReservation(requestDto, principal.getName());
        double transactionMs = (System.nanoTime() - started) / 1_000_000.0;

        ResponseEntity.BodyBuilder created = ResponseEntity.status(HttpStatus.CREATED);
        if (exposeTransactionTime) {
            created.header(TRANSACTION_TIME_HEADER, String.format(Locale.ROOT, "%.2f", transactionMs));
        }
        return created.body(response);
    }

    @GetMapping("/mine")
    public ResponseEntity<java.util.List<ReservationResponseDto>> getMyReservations(Principal principal) {
        return ResponseEntity.ok(reservationService.getReservationsForUser(principal.getName()));
    }

    @DeleteMapping("/{reservationId}")
    public ResponseEntity<Void> cancelReservation(@PathVariable Long reservationId, Principal principal) {
        reservationService.cancelReservation(reservationId, principal.getName());
        return ResponseEntity.noContent().build();
    }
}
