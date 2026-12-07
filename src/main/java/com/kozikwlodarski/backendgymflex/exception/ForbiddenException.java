package com.kozikwlodarski.backendgymflex.exception;

/**
 * Zalogowany użytkownik nie ma uprawnień do operacji (HTTP 403).
 */
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
