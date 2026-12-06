package com.kozikwlodarski.backendgymflex.repository;

import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.stereotype.Repository;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLogEntity, Long> {

    // autor wpisu od razu w jednym zapytaniu, inaczej lista robi osobny SELECT na każdy wiersz
    @Override
    @EntityGraph(attributePaths = "users")
    List<AuditLogEntity> findAll();
}