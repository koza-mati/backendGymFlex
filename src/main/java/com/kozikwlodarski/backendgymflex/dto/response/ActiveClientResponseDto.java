package com.kozikwlodarski.backendgymflex.dto.response;

/**
 * Klient z ważnym, opłaconym karnetem i co najmniej 3 obecnościami w ostatnich 30 dniach.
 */
public record ActiveClientResponseDto(Long id, String firstName, String lastName, long trainings30d) {
}
