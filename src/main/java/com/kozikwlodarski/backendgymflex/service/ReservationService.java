package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.dto.request.CreateReservationRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.ReservationResponseDto;
import com.kozikwlodarski.backendgymflex.entity.*;
import com.kozikwlodarski.backendgymflex.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.security.Principal;

@Service
@RequiredArgsConstructor
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final FitnessClassRepository fitnessClassRepository;
    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final AuditLogRepository auditLogRepository;

    @Transactional(readOnly = true)
    public java.util.List<ReservationResponseDto> getReservationsForUser(String email) {
        UsersEntity user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono zalogowanego użytkownika."));
        return reservationRepository.findByUsersId(user.getId()).stream().map(this::toResponse).toList();
    }

    @Transactional
    public void cancelReservation(Long reservationId, String email) {
        ReservationEntity reservation = reservationRepository.findByIdAndUsersEmail(reservationId, email)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono rezerwacji."));
        if (!"CONFIRMED".equals(reservation.getStatus())) {
            throw new IllegalStateException("Ta rezerwacja jest już anulowana lub zakończona.");
        }
        if (!reservation.getFitnessClass().getStartTime().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Rezerwację można anulować tylko przed rozpoczęciem zajęć.");
        }
        reservation.setStatus("CANCELLED");
        AuditLogEntity auditLog = new AuditLogEntity();
        auditLog.setUsers(reservation.getUsers());
        auditLog.setAction("RESERVATION_CANCELLED");
        auditLog.setEntityName("RESERVATIONS");
        auditLog.setEntityId(reservation.getId());
        auditLog.setDetails("Wypisanie z zajęć: " + reservation.getFitnessClass().getTitle());
        auditLogRepository.save(auditLog);
    }

    private ReservationResponseDto toResponse(ReservationEntity reservation) {
        ReservationResponseDto response = new ReservationResponseDto();
        response.setReservationId(reservation.getId());
        response.setFitnessClassId(reservation.getFitnessClass().getId());
        response.setUserId(reservation.getUsers().getId());
        response.setUserFullName(reservation.getUsers().getFirstName() + " " + reservation.getUsers().getLastName());
        response.setClassName(reservation.getFitnessClass().getTitle());
        response.setStartTime(reservation.getFitnessClass().getStartTime());
        response.setEndTime(reservation.getFitnessClass().getEndTime());
        response.setStatus(reservation.getStatus());
        if (reservation.getFitnessClass().getTrainer() != null) {
            response.setTrainerFullName(reservation.getFitnessClass().getTrainer().getFirstName() + " " + reservation.getFitnessClass().getTrainer().getLastName());
        }
        return response;
    }

    /**
     * T1 – zapis na zajęcia (WB.02), w kolejności z dokumentu etapu 2. Najpierw blokujemy wiersz zajęć
     * (SELECT ... FOR UPDATE), a dopiero pod blokadą sprawdzamy, czy zajęcia się nie zaczęły, czy klient
     * ma ważny i opłacony karnet, czy nie jest już zapisany i czy jest wolne miejsce. Równoległe zapisy
     * na te same zajęcia czekają na COMMIT poprzedniego, więc nie zajmą jednocześnie ostatniego miejsca
     * (WNF.06). Każdy niespełniony warunek rzuca wyjątek i cała transakcja się wycofuje.
     */
    @Transactional
    public ReservationResponseDto createReservation(CreateReservationRequestDto requestDto, String email) {
        Long classId = requestDto.getFitnessClassId();

        // 1. blokada wiersza zajęć trzyma się do końca transakcji
        FitnessClassEntity fitnessClass = fitnessClassRepository.findByIdAndLockForUpdate(classId)
                .orElseThrow(() -> new NotFoundException("Zajęcia nie istnieją lub są nieaktywne."));
        ensureNotStarted(fitnessClass.getStartTime());

        UsersEntity user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono zalogowanego użytkownika."));

        // 2. aktywny, opłacony i ważny dziś karnet (WF.07)
        boolean hasActiveMembership = membershipRepository.hasActiveAndPaidMembership(user.getId(), LocalDate.now());
        if (!hasActiveMembership) {
            throw new IllegalStateException("Brak aktywnego i opłaconego karnetu.");
        }

        // WF.08; przy dwóch równoległych zapisach tego samego klienta drugi i tak zatrzyma indeks uq_reservation_active
        boolean alreadyBooked = reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(user.getId(), classId, "CONFIRMED");
        if (alreadyBooked) {
            throw new IllegalStateException("Jesteś już zapisany na te zajęcia.");
        }

        // 3. liczone na zablokowanym wierszu, więc wynik jest aktualny do końca transakcji (WF.06)
        int currentBookings = reservationRepository.countByFitnessClassIdAndStatus(classId, "CONFIRMED");
        if (currentBookings >= fitnessClass.getMaxCapacity()) {
            throw new IllegalStateException("Brak wolnych miejsc na wybranych zajęciach.");
        }

        // 4. INSERT rezerwacji i wpis do dziennika
        ReservationEntity reservation = new ReservationEntity();
        reservation.setUsers(user);
        reservation.setFitnessClass(fitnessClass);
        reservation.setStatus("CONFIRMED");

        ReservationEntity savedReservation = reservationRepository.save(reservation);

        AuditLogEntity auditLog = new AuditLogEntity();
        auditLog.setUsers(user);
        auditLog.setAction("RESERVATION_CREATED");
        auditLog.setEntityName("RESERVATIONS");
        auditLog.setEntityId(savedReservation.getId());
        auditLog.setDetails("Zapis na zajęcia: " + fitnessClass.getTitle());

        auditLogRepository.save(auditLog);

        ReservationResponseDto response = new ReservationResponseDto();
        response.setReservationId(savedReservation.getId());
        response.setFitnessClassId(fitnessClass.getId());
        response.setUserId(user.getId());
        response.setUserFullName(user.getFirstName() + " " + user.getLastName());
        response.setClassName(fitnessClass.getTitle());
        response.setStartTime(fitnessClass.getStartTime());
        response.setEndTime(fitnessClass.getEndTime());
        response.setStatus(savedReservation.getStatus());

        if (fitnessClass.getTrainer() != null) {
            response.setTrainerFullName(fitnessClass.getTrainer().getFirstName() + " " + fitnessClass.getTrainer().getLastName());
        }

        return response;
    }

    private static void ensureNotStarted(LocalDateTime startTime) {
        if (!startTime.isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Nie można zapisać się na zajęcia, które już się rozpoczęły.");
        }
    }
}
