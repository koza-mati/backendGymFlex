package com.kozikwlodarski.backendgymflex.exception;

/**
 * Szukany zasób nie istnieje (HTTP 404).
 */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
