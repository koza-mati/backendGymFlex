package com.kozikwlodarski.backendgymflex.repository;

/**
 * Wiersz raportu najaktywniejszych klientów (natywne zapytanie w UserRepository).
 */
public interface ActiveClientProjection {
    Long getId();
    String getFirstName();
    String getLastName();
    Long getTrainings30d();
}
