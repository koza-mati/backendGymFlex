package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.FitnessClassEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.query.Procedure;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface FitnessClassRepository extends JpaRepository<FitnessClassEntity, Long> {

    List<FitnessClassEntity> findAllByStartTimeBetweenAndIsActiveTrue(LocalDateTime start, LocalDateTime end);

    List<FitnessClassEntity> findAllByIsActiveTrueAndStartTimeAfterOrderByStartTimeAsc(LocalDateTime startTime);
    List<FitnessClassEntity> findAllByTrainerEmailAndIsActiveTrueOrderByStartTimeAsc(String email);

    @Query(value = "SELECT class_id AS \"classId\", title, start_time AS \"startTime\", trainer, " +
            "max_capacity AS \"maxCapacity\", booked, occupancy_pct AS \"occupancyPct\" " +
            "FROM v_class_occupancy ORDER BY start_time ASC", nativeQuery = true)
    List<ClassOccupancyProjection> findUpcomingOccupancyByStartTime();

    @Query(value = "SELECT class_id AS \"classId\", title, start_time AS \"startTime\", trainer, " +
            "max_capacity AS \"maxCapacity\", booked, occupancy_pct AS \"occupancyPct\" " +
            "FROM v_class_occupancy ORDER BY occupancy_pct DESC, start_time ASC", nativeQuery = true)
    List<ClassOccupancyProjection> findUpcomingOccupancyByPercentage();

    // T1, część bez blokady: sama data startu aktywnych zajęć (bez wczytywania encji do kontekstu)
    @Query("SELECT f.startTime FROM FitnessClassEntity f WHERE f.id = :id AND f.isActive = true")
    Optional<LocalDateTime> findStartTimeOfActiveClass(@Param("id") Long id);

    // T1: SELECT ... FOR UPDATE – równoległe zapisy na te same zajęcia czekają w kolejce, więc limit miejsc się nie rozjedzie
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM FitnessClassEntity f WHERE f.id = :id AND f.isActive = true")
    Optional<FitnessClassEntity> findByIdAndLockForUpdate(@Param("id") Long id);

    // procedura z migracji V2
    @Procedure(procedureName = "cancel_class")
    void cancelClass(@Param("p_class_id") Long classId, @Param("p_admin_id") Long adminId);
}
