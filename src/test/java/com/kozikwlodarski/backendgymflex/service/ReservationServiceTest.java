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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * T1 (WB.02): zapis wymaga ważnego karnetu i wolnego miejsca; nie można zapisać się drugi raz
 * ani na zajęcia, które już się zaczęły.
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

    private void classAndClientExist() {
        when(fitnessClassRepository.findByIdAndLockForUpdate(10L)).thenReturn(Optional.of(fitnessClass));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(client));
    }

    @Test
    void createsReservationAndAuditLogWhenAllConditionsMet() {
        classAndClientExist();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(true);
        when(reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED")).thenReturn(false);
        when(reservationRepository.countByFitnessClassIdAndStatus(10L, "CONFIRMED")).thenReturn(1);
        when(reservationRepository.save(any(ReservationEntity.class))).thenAnswer(invocation -> {
            ReservationEntity saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });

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
    void usesPessimisticLockWhenLoadingClass() {
        classAndClientExist();
        when(membershipRepository.hasActiveAndPaidMembership(anyLong(), any())).thenReturn(false);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class);

        verify(fitnessClassRepository).findByIdAndLockForUpdate(10L);
        verify(fitnessClassRepository, never()).findById(anyLong());
    }

    @Test
    void rejectsClientWithoutActivePaidMembership() {
        classAndClientExist();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(false);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("karnetu");
        verify(reservationRepository, never()).save(any());
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void rejectsWhenClassIsFull() {
        classAndClientExist();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(true);
        when(reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED")).thenReturn(false);
        when(reservationRepository.countByFitnessClassIdAndStatus(10L, "CONFIRMED")).thenReturn(2);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Brak wolnych miejsc");
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsDoubleBooking() {
        classAndClientExist();
        when(membershipRepository.hasActiveAndPaidMembership(3L, LocalDate.now())).thenReturn(true);
        when(reservationRepository.existsByUsersIdAndFitnessClassIdAndStatus(3L, 10L, "CONFIRMED")).thenReturn(true);

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("już zapisany");
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsClassThatAlreadyStarted() {
        fitnessClass.setStartTime(LocalDateTime.now().minusMinutes(5));
        when(fitnessClassRepository.findByIdAndLockForUpdate(10L)).thenReturn(Optional.of(fitnessClass));

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("rozpoczęły");
        verify(reservationRepository, never()).save(any());
    }

    @Test
    void rejectsMissingOrInactiveClass() {
        when(fitnessClassRepository.findByIdAndLockForUpdate(10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reservationService.createReservation(request, EMAIL))
                .isInstanceOf(NotFoundException.class);
    }
}
