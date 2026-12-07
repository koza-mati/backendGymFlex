package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.dto.request.CreateReservationRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.ReservationResponseDto;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.entity.FitnessClassEntity;
import com.kozikwlodarski.backendgymflex.entity.ReservationEntity;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.FitnessClassRepository;
import com.kozikwlodarski.backendgymflex.repository.MembershipRepository;
import com.kozikwlodarski.backendgymflex.repository.ReservationRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * T1 (WB.02): zapis wymaga ważnego karnetu i wolnego miejsca; nie można zapisać się drugi raz
 * ani na zajęcia, które już się zaczęły. Wiersz zajęć jest blokowany dopiero po sprawdzeniu klienta,
 * a pod blokadą zajęcia są sprawdzane jeszcze raz i liczone są miejsca.
 */
@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    private static final String EMAIL = "kasia@gymflex.local";

    @Mock private ReservationRepository reservationRepository;
    @Mock private FitnessClassRepository fitnessClassRepository;
    @Mock private UserRepository userRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private AuditLogRepository auditLogRepository;

    @InjectMocks private ReservationService reservationService;

    private UsersEntity client;
    private FitnessClassEntity fitnessClass;
    private CreateReservationRequestDto request;

    @BeforeEach
    void setUp() {
        UsersEntity trainer = new UsersEntity();
        trainer.setId(2L);
        trainer.setFirstName("Tomasz");
        trainer.setLastName("Nowak");

        client = new UsersEntity();
        client.setId(3L);
        client.setFirstName("Katarzyna");
        client.setLastName("Kowalska");
        client.setEmail(EMAIL);

        fitnessClass = new FitnessClassEntity();
        fitnessClass.setId(10L);
        fitnessClass.setTitle("Joga");
        fitnessClass.setTrainer(trainer);
        fitnessClass.setMaxCapacity(2);
        fitnessClass.setStartTime(LocalDateTime.now().plusDays(1));
        fitnessClass.setEndTime(LocalDateTime.now().plusDays(1).plusHours(1));

        request = new CreateReservationRequestDto();
        request.setFitnessClassId(10L);
    }

    // część T1 bez blokady: zajęcia istnieją i się nie zaczęły, klient jest w bazie
    private void classIsOpenAndClientExists() {
        when(fitnessClassRepository.findStartTimeOfActiveClass(10L)).thenReturn(Optional.of(fitnessClass.getStartTime()));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(client));
    }

    private void clientMayBook() {
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(true);
        when(reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED")).thenReturn(false);
    }

    private void classIsLocked() {
        when(fitnessClassRepository.findByIdAndLockForUpdate(10L)).thenReturn(Optional.of(fitnessClass));
    }

    private void saveAssignsId() {
        when(reservationRepository.save(any(ReservationEntity.class))).thenAnswer(invocation -> {
            ReservationEntity saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
    }

    @Test
    void createsReservationAndAuditLogWhenAllConditionsMet() {
        classIsOpenAndClientExists();
        clientMayBook();
        classIsLocked();
        when(reservationRepository.countByFitnessClassIdAndStatus(10L, "CONFIRMED")).thenReturn(1);
        saveAssignsId();

        ReservationResponseDto response = reservationService.createReservation(request, EMAIL);

        assertThat(response.getReservationId()).isEqualTo(99L);
        assertThat(response.getFitnessClassId()).isEqualTo(10L);
        assertThat(response.getStatus()).isEqualTo("CONFIRMED");
        ArgumentCaptor<AuditLogEntity> audit = ArgumentCaptor.forClass(AuditLogEntity.class);
        verify(auditLogRepository).save(audit.capture());
        assertThat(audit.getValue().getAction()).isEqualTo("RESERVATION_CREATED");
        assertThat(audit.getValue().getEntityName()).isEqualTo("RESERVATIONS");
        assertThat(audit.getValue().getEntityId()).isEqualTo(99L);
    }

    @Test
    void locksClassAfterClientChecksAndCountsSeatsUnderLock() {
        classIsOpenAndClientExists();
        clientMayBook();
        classIsLocked();
        when(reservationRepository.countByFitnessClassIdAndStatus(10L, "CONFIRMED")).thenReturn(0);
        saveAssignsId();

        reservationService.createReservation(request, EMAIL);

        InOrder order = inOrder(membershipRepository, reservationRepository, fitnessClassRepository, auditLogRepository);
        order.verify(membershipRepository).hasActiveAndPaidMembership(3L, LocalDate.now());
        order.verify(reservationRepository).existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED");
        order.verify(fitnessClassRepository).findByIdAndLockForUpdate(10L);
        order.verify(reservationRepository).countByFitnessClassIdAndStatus(10L, "CONFIRMED");
        order.verify(reservationRepository).save(any(ReservationEntity.class));
        order.verify(auditLogRepository).save(any(AuditLogEntity.class));
        verify(fitnessClassRepository, never()).findById(anyLong());
    }

    @Test
    void rejectsClientWithoutActivePaidMembershipBeforeLocking() {
        classIsOpenAndClientExists();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(false);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("karnetu");
        verify(fitnessClassRepository, never()).findByIdAndLockForUpdate(anyLong());
        verify(reservationRepository, never()).save(any());
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void rejectsWhenClassIsFull() {
        classIsOpenAndClientExists();
        clientMayBook();
        classIsLocked();
        when(reservationRepository.countByFitnessClassIdAndStatus(10L, "CONFIRMED")).thenReturn(2);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Brak wolnych miejsc");
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsDoubleBookingBeforeLocking() {
        classIsOpenAndClientExists();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(true);
        when(reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED")).thenReturn(true);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("już zapisany");
        verify(fitnessClassRepository, never()).findByIdAndLockForUpdate(anyLong());
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsClassThatAlreadyStarted() {
        when(fitnessClassRepository.findStartTimeOfActiveClass(10L))
                .thenReturn(Optional.of(LocalDateTime.now().minusMinutes(5)));

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("rozpoczęły");
        verify(fitnessClassRepository, never()).findByIdAndLockForUpdate(anyLong());
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsMissingOrInactiveClass() {
        when(fitnessClassRepository.findStartTimeOfActiveClass(10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(NotFoundException.class);
        verify(fitnessClassRepository, never()).findByIdAndLockForUpdate(anyLong());
    }

    @Test
    void rechecksClassUnderLockWhenItWasCancelledInTheMeantime() {
        classIsOpenAndClientExists();
        clientMayBook();
        when(fitnessClassRepository.findByIdAndLockForUpdate(10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(NotFoundException.class);
        verify(reservationRepository, never()).countByFitnessClassIdAndStatus(anyLong(), any());
        verify(reservationRepository, never()).save(any());
    }

    private ReservationEntity clientReservation(String status) {
        ReservationEntity reservation = new ReservationEntity();
        reservation.setId(50L);
        reservation.setUsers(client);
        reservation.setFitnessClass(fitnessClass);
        reservation.setStatus(status);
        when(reservationRepository.findByIdAndUsersEmail(50L, EMAIL)).thenReturn(Optional.of(reservation));
        return reservation;
    }

    @Test
    void cancellingInactiveReservationHasOwnMessage() {
        ReservationEntity reservation = clientReservation("CANCELLED");

        assertThatThrownBy(() -> reservationService.cancelReservation(50L, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Ta rezerwacja jest już anulowana lub zakończona.");
        assertThat(reservation.getStatus()).isEqualTo("CANCELLED");
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void cancellingAfterClassStartedIsRejected() {
        fitnessClass.setStartTime(LocalDateTime.now().minusMinutes(5));
        ReservationEntity reservation = clientReservation("CONFIRMED");

        assertThatThrownBy(() -> reservationService.cancelReservation(50L, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("przed rozpoczęciem");
        assertThat(reservation.getStatus()).isEqualTo("CONFIRMED");
    }
}
