package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.dto.response.FitnessClassResponseDto;
import com.kozikwlodarski.backendgymflex.entity.FitnessClassEntity;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.FitnessClassRepository;
import com.kozikwlodarski.backendgymflex.repository.ReservationRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Grafik pokazuje liczbę zapisanych osób, policzoną jednym zapytaniem dla wszystkich zajęć naraz.
 */
@ExtendWith(MockitoExtension.class)
class ScheduleTest {

    @Mock private FitnessClassRepository fitnessClassRepository;
    @Mock private ReservationRepository reservationRepository;
    @Mock private UserRepository userRepository;
    @Mock private AuditLogRepository auditLogRepository;
    @Mock private ApplicationEventPublisher eventPublisher;

    @InjectMocks private FitnessClassService fitnessClassService;

    private static FitnessClassEntity fitnessClass(long id, int capacity) {
        UsersEntity trainer = new UsersEntity();
        trainer.setId(2L);
        trainer.setFirstName("Anna");
        trainer.setLastName("Wiśniewska");
        FitnessClassEntity entity = new FitnessClassEntity();
        entity.setId(id);
        entity.setTitle("Zajęcia " + id);
        entity.setTrainer(trainer);
        entity.setMaxCapacity(capacity);
        entity.setStartTime(LocalDateTime.now().plusDays(1));
        entity.setEndTime(LocalDateTime.now().plusDays(1).plusHours(1));
        return entity;
    }

    @Test
    void scheduleContainsNumberOfConfirmedReservations() {
        when(fitnessClassRepository.findAllByIsActiveTrueAndStartTimeAfterOrderByStartTimeAsc(any()))
                .thenReturn(List.of(fitnessClass(11L, 5), fitnessClass(12L, 10)));
        when(reservationRepository.countConfirmedByClassIds(List.of(11L, 12L)))
                .thenReturn(List.<Object[]>of(new Object[] {11L, 5L}));

        List<FitnessClassResponseDto> schedule = fitnessClassService.getSchedule();

        assertThat(schedule).extracting(FitnessClassResponseDto::getId, FitnessClassResponseDto::getBooked)
                .containsExactly(tuple(11L, 5), tuple(12L, 0));
    }

    @Test
    void emptyScheduleDoesNotQueryReservations() {
        when(fitnessClassRepository.findAllByIsActiveTrueAndStartTimeAfterOrderByStartTimeAsc(any())).thenReturn(List.of());

        assertThat(fitnessClassService.getSchedule()).isEmpty();
        verify(reservationRepository, never()).countConfirmedByClassIds(anyCollection());
    }
}
