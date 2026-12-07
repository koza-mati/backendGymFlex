package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.MembershipEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface MembershipRepository extends JpaRepository<MembershipEntity, Long> {

    List<MembershipEntity> findByUsersId(Long usersId);

    // userId = null zwraca karnety wszystkich klientów
    @Query("SELECT m FROM MembershipEntity m JOIN FETCH m.users u JOIN FETCH m.membershipType " +
            "WHERE :userId IS NULL OR u.id = :userId " +
            "ORDER BY m.endDate DESC, m.id DESC")
    List<MembershipEntity> findAllWithClient(@Param("userId") Long userId);

    // T2: nowy karnet startuje dzień po końcu ostatniego opłaconego, więc okresy się nie nakładają
    @Query("SELECT MAX(m.endDate) FROM MembershipEntity m " +
            "WHERE m.users.id = :userId AND m.isActive = true " +
            "AND EXISTS (SELECT p FROM PaymentsEntity p WHERE p.membershipEntity = m AND p.status = 'PAID')")
    Optional<LocalDate> findLatestEndDateForUser(@Param("userId") Long userId);

    // T1: zapisać się można tylko z karnetem ważnym w danym dniu i opłaconym
    @Query("SELECT COUNT(m) > 0 FROM MembershipEntity m " +
            "WHERE m.users.id = :userId " +
            "AND m.isActive = true " +
            "AND :currentDate BETWEEN m.startDate AND m.endDate " +
            "AND EXISTS (SELECT p FROM PaymentsEntity p WHERE p.membershipEntity = m AND p.status = 'PAID')")
    boolean hasActiveAndPaidMembership(@Param("userId") Long userId, @Param("currentDate") LocalDate currentDate);
}
