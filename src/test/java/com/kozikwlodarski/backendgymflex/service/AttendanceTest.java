package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.dto.request.AttendanceRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.ReservationResponseDto;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.entity.FitnessClassEntity;
import com.kozikwlodarski.backendgymflex.entity.ReservationEntity;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.exception.ForbiddenException;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.FitnessClassRepository;
import com.kozikwlodarski.backendgymflex.repository.ReservationRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * T4 (WF.05): obecność oznacza tylko trener prowadzący, dopiero po starcie zajęć i tylko przy potwierdzonej rezerwacji.
 */
@ExtendWith(MockitoExtension.class)
class AttendanceTest {

    private static final String TRAINER_EMAIL = "tomasz@gymflex.local";

    @Mock private FitnessClassRepository fitnessClassRepository;
    @Mock private ReservationRepository reservationRepository;
    @Mock private UserRepository userRepository;
    @Mock private AuditLogRepository auditLogRepository;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks private FitnessClassService fitnessClassService;

    private UsersEntity trainer;
    private FitnessClassEntity fitnessClass;
    private ReservationEntity reservation;

    @BeforeEach
    void setUp() {
        trainer = new UsersEntity();
        trainer.setId(2L);
        trainer.setEmail(TRAINER_EMAIL);
        trainer.setRole("TRAINER");

        fitnessClass = new FitnessClassEntity();
        fitnessClass.setId(10L);
        fitnessClass.setTrainer(trainer);
        fitnessClass.setActive(true);
        fitnessClass.setStartTime(LocalDateTime.now().minusMinutes(15));
        fitnessClass.setEndTime(LocalDateTime.now().plusMinutes(45));

        UsersEntity client = new UsersEntity();
        client.setId(4L);
        client.setFirstName("Katarzyna");
        client.setLastName("Kowalska");

        reservation = new ReservationEntity();
        reservation.setId(77L);
        reservation.setUsers(client);
        reservation.setStatus("CONFIRMED");
    }

    private AttendanceRequestDto status(String value) {
        AttendanceRequestDto request = new AttendanceRequestDto();
        request.setStatus(value);
        return request;
    }

    @Test
    void trainerMarksAttendanceDuringOwnClass() {
        when(fitnessClassRepository.findById(10L)).thenReturn(Optional.of(fitnessClass));
        when(reservationRepository.findByIdAndFitnessClassId(77L, 10L)).thenReturn(Optional.of(reservation));
        when(userRepository.findByEmail(TRAINER_EMAIL)).thenReturn(Optional.of(trainer));

        fitnessClassService.markAttendance(10L, 77L, TRAINER_EMAIL, status("ATTENDED"));

        assertThat(reservation.getStatus()).isEqualTo("ATTENDED");
        ArgumentCaptor<AuditLogEntity> audit = ArgumentCaptor.forClass(AuditLogEntity.class);
        verify(auditLogRepository).save(audit.capture());
        assertThat(audit.getValue().getAction()).isEqualTo("ATTENDANCE_MARKED");
        assertThat(audit.getValue().getEntityId()).isEqualTo(77L);
        assertThat(audit.getValue().getDetails()).isEqualTo("Obecność: Katarzyna Kowalska");
    }

    @Test
    void otherTrainerCannotMarkAttendance() {
        when(fitnessClassRepository.findById(10L)).thenReturn(Optional.of(fitnessClass));

        assertThatThrownBy(() -> fitnessClassService.markAttendance(10L, 77L, "anna@gymflex.local", status("ATTENDED")))
                .isInstanceOf(ForbiddenException.class);
        assertThat(reservation.getStatus()).isEqualTo("CONFIRMED");
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void attendanceCannotBeMarkedBeforeClassStarts() {
        fitnessClass.setStartTime(LocalDateTime.now().plusHours(2));
        when(fitnessClassRepository.findById(10L)).thenReturn(Optional.of(fitnessClass));

        assertThatThrownBy(() -> fitnessClassService.markAttendance(10L, 77L, TRAINER_EMAIL, status("NO_SHOW")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("rozpoczęciu");
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void participantsIncludeAlreadyMarkedReservations() {
        reservation.setStatus("ATTENDED");
        when(fitnessClassRepository.findById(10L)).thenReturn(Optional.of(fitnessClass));
        when(userRepository.findByEmail(TRAINER_EMAIL)).thenReturn(Optional.of(trainer));
        when(reservationRepository.findByFitnessClassIdAndStatusNotOrderByUsersLastNameAscUsersFirstNameAsc(10L, "CANCELLED"))
                .thenReturn(List.of(reservation));

        List<ReservationResponseDto> participants = fitnessClassService.getClassParticipants(10L, TRAINER_EMAIL);

        assertThat(participants).singleElement().satisfies(p -> {
            assertThat(p.getUserFullName()).isEqualTo("Katarzyna Kowalska");
            assertThat(p.getStatus()).isEqualTo("ATTENDED");
        });
    }

    @Test
    void onlyConfirmedReservationCanChangeStatus() {
        reservation.setStatus("CANCELLED");
        when(fitnessClassRepository.findById(10L)).thenReturn(Optional.of(fitnessClass));
        when(reservationRepository.findByIdAndFitnessClassId(77L, 10L)).thenReturn(Optional.of(reservation));

        assertThatThrownBy(() -> fitnessClassService.markAttendance(10L, 77L, TRAINER_EMAIL, status("ATTENDED")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(reservation.getStatus()).isEqualTo("CANCELLED");
    }
}
