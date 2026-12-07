package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.ReservationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ReservationRepository extends JpaRepository<ReservationEntity, Long> {
    int countByFitnessClassIdAndStatus(Long classId, String status);

    // liczba zapisanych dla całego grafiku jednym zapytaniem; każdy wiersz to [classId, liczba]
    @Query("SELECT r.fitnessClass.id, COUNT(r) FROM ReservationEntity r "
            + "WHERE r.status = 'CONFIRMED' AND r.fitnessClass.id IN :classIds GROUP BY r.fitnessClass.id")
    List<Object[]> countConfirmedByClassIds(@Param("classIds") Collection<Long> classIds);

    boolean existsByUsersIdAndFitnessClassIdAndStatus(Long userId, Long classId, String status);

    List<ReservationEntity> findByUsersId(Long userId);

    List<ReservationEntity> findByFitnessClassIdAndStatus(Long classId, String status);

    List<ReservationEntity> findByFitnessClassIdAndStatusNotOrderByUsersLastNameAscUsersFirstNameAsc(Long classId, String status);
    Optional<ReservationEntity> findByIdAndUsersEmail(Long id, String email);
    Optional<ReservationEntity> findByIdAndFitnessClassId(Long id, Long classId);
}
