package com.kozikwlodarski.backendgymflex.event;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Odwołane zajęcia razem z osobami, które miały na nie potwierdzoną rezerwację.
 * Wszystkie dane do maila są zebrane przed commitem, bo wysyłka działa już poza transakcją.
 */
public record ClassCancelledEvent(
        String classTitle,
        LocalDateTime startTime,
        LocalDateTime endTime,
        String trainerName,
        List<Participant> participants) {

    public record Participant(String email, String firstName) {
    }
}
