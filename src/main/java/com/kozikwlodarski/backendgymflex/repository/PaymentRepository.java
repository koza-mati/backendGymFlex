package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.PaymentsEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface PaymentRepository extends JpaRepository<PaymentsEntity, Long> {
    Optional<PaymentsEntity> findByMembershipEntityId(Long membershipId);
    @EntityGraph(attributePaths = {"membershipEntity.users", "membershipEntity.membershipType"})
    List<PaymentsEntity> findByMembershipEntityUsersEmail(String email);

    // klient i typ karnetu w tym samym zapytaniu – lista dla admina pokazuje je przy każdej płatności
    @Override
    @EntityGraph(attributePaths = {"membershipEntity.users", "membershipEntity.membershipType"})
    List<PaymentsEntity> findAll();
}
