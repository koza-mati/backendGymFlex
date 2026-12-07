package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.exception.ForbiddenException;
import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.repository.FitnessClassRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.kozikwlodarski.backendgymflex.repository.ReservationRepository;
import com.kozikwlodarski.backendgymflex.dto.response.ClassOccupancyResponseDto;
import com.kozikwlodarski.backendgymflex.entity.FitnessClassEntity;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import com.kozikwlodarski.backendgymflex.dto.request.FitnessClassRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.FitnessClassResponseDto;
import com.kozikwlodarski.backendgymflex.dto.response.ReservationResponseDto;
import com.kozikwlodarski.backendgymflex.dto.request.AttendanceRequestDto;
import com.kozikwlodarski.backendgymflex.entity.ReservationEntity;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.ClassOccupancyProjection;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.event.ClassCancelledEvent;
import org.springframework.context.ApplicationEventPublisher;

@Service
@RequiredArgsConstructor
public class FitnessClassService {

    private final FitnessClassRepository fitnessClassRepository;
    private final ReservationRepository reservationRepository;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public List<FitnessClassResponseDto> getSchedule() {
        return toScheduleResponses(fitnessClassRepository.findAllByIsActiveTrueAndStartTimeAfterOrderByStartTimeAsc(LocalDateTime.now()));
    }

    @Transactional(readOnly = true)
    public List<FitnessClassResponseDto> getTrainerSchedule(String email) {
        return toScheduleResponses(fitnessClassRepository.findAllByTrainerEmailAndIsActiveTrueOrderByStartTimeAsc(email));
    }

    @Transactional
    public FitnessClassResponseDto createClass(FitnessClassRequestDto request, String adminEmail) {
        var admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono administratora."));
        if (!"ADMIN".equals(admin.getRole())) {
            throw new ForbiddenException("Zajęcia może dodać tylko administrator.");
        }
        if (request.getTrainerId() == null) {
            throw new IllegalArgumentException("Wybierz trenera prowadzącego zajęcia.");
        }
        var trainer = userRepository.findById(request.getTrainerId())
                .filter(user -> "TRAINER".equals(user.getRole()) && user.isActive())
                .orElseThrow(() -> new IllegalArgumentException("Wybrane konto nie jest aktywnym trenerem."));
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new IllegalArgumentException("Koniec zajęć musi być późniejszy niż ich początek.");
        }
        FitnessClassEntity entity = new FitnessClassEntity();
        entity.setTrainer(trainer);
        entity.setTitle(request.getTitle());
        entity.setMaxCapacity(request.getMaxCapacity());
        entity.setStartTime(request.getStartTime());
        entity.setEndTime(request.getEndTime());
        entity.setTrainer(trainer);
        return toScheduleResponse(fitnessClassRepository.save(entity), 0);
    }

    @Transactional
    public FitnessClassResponseDto updateClass(Long classId, FitnessClassRequestDto request, String adminEmail) {
        if (!"ADMIN".equals(userRepository.findByEmail(adminEmail).orElseThrow().getRole())) {
            throw new ForbiddenException("Grafik może edytować tylko administrator.");
        }
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new IllegalArgumentException("Koniec zajęć musi być późniejszy niż ich początek.");
        }
        FitnessClassEntity entity = fitnessClassRepository.findById(classId)
                .filter(FitnessClassEntity::isActive)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono aktywnych zajęć."));
        int booked = reservationRepository.countByFitnessClassIdAndStatus(classId, "CONFIRMED");
        if (request.getMaxCapacity() < booked) {
            throw new IllegalStateException("Limit miejsc nie może być mniejszy niż liczba aktualnych rezerwacji.");
        }
        entity.setTitle(request.getTitle());
        entity.setMaxCapacity(request.getMaxCapacity());
        entity.setStartTime(request.getStartTime());
        entity.setEndTime(request.getEndTime());
        if (request.getTrainerId() != null) {
            entity.setTrainer(userRepository.findById(request.getTrainerId())
                    .filter(user -> "TRAINER".equals(user.getRole()) && user.isActive())
                    .orElseThrow(() -> new IllegalArgumentException("Wybrane konto nie jest aktywnym trenerem.")));
        }
        return toScheduleResponse(entity, booked);
    }

    @Transactional
    public void markAttendance(Long classId, Long reservationId, String trainerEmail, AttendanceRequestDto request) {
        FitnessClassEntity fitnessClass = fitnessClassRepository.findById(classId)
                .filter(FitnessClassEntity::isActive)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono aktywnych zajęć."));
        // T4: obecność oznacza wyłącznie trener prowadzący te zajęcia, od chwili ich rozpoczęcia
        if (!fitnessClass.getTrainer().getEmail().equals(trainerEmail)) {
            throw new ForbiddenException("Możesz oznaczać obecność tylko na własnych zajęciach.");
        }
        if (fitnessClass.getStartTime().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Obecność można oznaczyć dopiero po rozpoczęciu zajęć.");
        }
        ReservationEntity reservation = reservationRepository.findByIdAndFitnessClassId(reservationId, classId)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono rezerwacji dla tych zajęć."));
        if (!"CONFIRMED".equals(reservation.getStatus())) {
            throw new IllegalStateException("Można oznaczyć tylko potwierdzoną rezerwację.");
        }
        reservation.setStatus(request.getStatus());
        AuditLogEntity auditLog = new AuditLogEntity();
        auditLog.setUsers(userRepository.findByEmail(trainerEmail).orElseThrow());
        auditLog.setAction("ATTENDANCE_MARKED");
        auditLog.setEntityName("RESERVATIONS");
        auditLog.setEntityId(reservationId);
        auditLog.setDetails(("ATTENDED".equals(request.getStatus()) ? "Obecność" : "Nieobecność")
                + ": " + reservation.getUsers().getFirstName() + " " + reservation.getUsers().getLastName());
        auditLogRepository.save(auditLog);
    }

    private List<FitnessClassResponseDto> toScheduleResponses(List<FitnessClassEntity> classes) {
        if (classes.isEmpty()) {
            return List.of();
        }
        Map<Long, Long> booked = reservationRepository
                .countConfirmedByClassIds(classes.stream().map(FitnessClassEntity::getId).toList()).stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
        return classes.stream()
                .map(entity -> toScheduleResponse(entity, booked.getOrDefault(entity.getId(), 0L).intValue()))
                .toList();
    }

    private FitnessClassResponseDto toScheduleResponse(FitnessClassEntity entity, int booked) {
        FitnessClassResponseDto dto = new FitnessClassResponseDto();
        dto.setId(entity.getId());
        dto.setTitle(entity.getTitle());
        dto.setTrainer(entity.getTrainer().getFirstName() + " " + entity.getTrainer().getLastName());
        dto.setTrainerId(entity.getTrainer().getId());
        dto.setMaxCapacity(entity.getMaxCapacity());
        dto.setBooked(booked);
        dto.setStartTime(entity.getStartTime());
        dto.setEndTime(entity.getEndTime());
        dto.setActive(entity.isActive());
        return dto;
    }

    @Transactional(readOnly = true)
    public List<ReservationResponseDto> getClassParticipants(Long classId, String trainerEmail) {
        FitnessClassEntity fitnessClass = fitnessClassRepository.findById(classId)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono zajęć."));
        if (!"ADMIN".equals(userRepository.findByEmail(trainerEmail).orElseThrow().getRole())
                && !fitnessClass.getTrainer().getEmail().equals(trainerEmail)) {
            throw new ForbiddenException("Możesz przeglądać uczestników tylko własnych zajęć.");
        }
        // także już oznaczone (ATTENDED, NO_SHOW), żeby trener widział całą listę, a nie tylko osoby do oznaczenia
        return reservationRepository.findByFitnessClassIdAndStatusNotOrderByUsersLastNameAscUsersFirstNameAsc(classId, "CANCELLED").stream().map(reservation -> {
            ReservationResponseDto dto = new ReservationResponseDto();
            dto.setReservationId(reservation.getId());
            dto.setFitnessClassId(fitnessClass.getId());
            dto.setUserId(reservation.getUsers().getId());
            dto.setUserFullName(reservation.getUsers().getFirstName() + " " + reservation.getUsers().getLastName());
            dto.setClassName(fitnessClass.getTitle());
            dto.setStartTime(fitnessClass.getStartTime());
            dto.setEndTime(fitnessClass.getEndTime());
            dto.setStatus(reservation.getStatus());
            dto.setTrainerFullName(fitnessClass.getTrainer().getFirstName() + " " + fitnessClass.getTrainer().getLastName());
            return dto;
        }).toList();
    }

    public List<ClassOccupancyResponseDto> getUpcomingOccupancy(String sort) {
        List<ClassOccupancyProjection> rows = "occupancy".equalsIgnoreCase(sort)
                ? fitnessClassRepository.findUpcomingOccupancyByPercentage()
                : fitnessClassRepository.findUpcomingOccupancyByStartTime();
        return rows.stream().map(row -> {
            ClassOccupancyResponseDto dto = new ClassOccupancyResponseDto();
            dto.setClassId(row.getClassId());
            dto.setTitle(row.getTitle());
            dto.setStartTime(row.getStartTime());
            dto.setTrainer(row.getTrainer());
            dto.setMaxCapacity(row.getMaxCapacity());
            dto.setBooked(row.getBooked().intValue());
            dto.setOccupancyPct(row.getOccupancyPct());
            return dto;
        }).toList();
    }

    /**
     * Odwołanie zajęć. Właściwa operacja jest w procedurze {@code cancel_class}: sprawdza rolę,
     * wyłącza zajęcia, anuluje potwierdzone rezerwacje i zapisuje wpis w dzienniku – wszystko albo nic.
     * Dane uczestników zbieramy wcześniej, bo po procedurze ich rezerwacje są już anulowane.
     * Maile wychodzą dopiero po commicie (ClassCancelledEvent), więc wycofana transakcja nikogo nie powiadomi.
     */
    @Transactional
    public void cancelClass(Long classId, String adminEmail) {
        var admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono administratora."));
        if (!"ADMIN".equals(admin.getRole())) {
            throw new ForbiddenException("Tylko administrator może odwołać zajęcia.");
        }
        FitnessClassEntity fitnessClass = fitnessClassRepository.findById(classId)
                .filter(FitnessClassEntity::isActive)
                .orElseThrow(() -> new NotFoundException("Zajęcia nie istnieją lub są już anulowane."));
        List<ClassCancelledEvent.Participant> participants = reservationRepository
                .findByFitnessClassIdAndStatus(classId, "CONFIRMED").stream()
                .map(reservation -> new ClassCancelledEvent.Participant(
                        reservation.getUsers().getEmail(), reservation.getUsers().getFirstName()))
                .toList();
        String trainerName = fitnessClass.getTrainer().getFirstName() + " " + fitnessClass.getTrainer().getLastName();
        fitnessClassRepository.cancelClass(classId, admin.getId());
        eventPublisher.publishEvent(new ClassCancelledEvent(fitnessClass.getTitle(), fitnessClass.getStartTime(),
                fitnessClass.getEndTime(), trainerName, participants));
    }
}
