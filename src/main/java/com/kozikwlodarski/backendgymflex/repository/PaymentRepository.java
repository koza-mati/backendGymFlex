package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.PaymentsEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface PaymentRepository extends JpaRepository<PaymentsEntity, Long> {
    // Pobranie płatności przypisanej do konkretnego karnetu (One-to-One)
    Optional<PaymentsEntity> findByMembershipEntityId(Long membershipId);
    @EntityGraph(attributePaths = {"membershipEntity.users", "membershipEntity.membershipType"})
    List<PaymentsEntity> findByMembershipEntityUsersEmail(String email);

    // Lista płatności dla admina razem z klientem i typem karnetu (bez N+1)
    @Override
    @EntityGraph(attributePaths = {"membershipEntity.users", "membershipEntity.membershipType"})
    List<PaymentsEntity> findAll();
}
