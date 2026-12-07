package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.exception.ForbiddenException;
import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.dto.request.UserRegisterRequestDto;
import com.kozikwlodarski.backendgymflex.dto.request.AdminUserCreateRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.ActiveClientResponseDto;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogRepository auditLogRepository;

    /**
     * Rejestracja klienta (WB.01). Rola zawsze CLIENT, hasło trafia do bazy tylko jako hash BCrypt (WNF.01).
     */
    @Transactional
    public UsersEntity registerUser(UserRegisterRequestDto requestDto) {
        // czytelny komunikat zamiast błędu z ograniczenia UNIQUE (WNF.03)
        if (userRepository.existsByEmail(requestDto.getEmail())) {
            throw new IllegalStateException("Użytkownik o podanym adresie e-mail już istnieje.");
        }

        UsersEntity user = new UsersEntity();
        user.setFirstName(requestDto.getFirstName());
        user.setLastName(requestDto.getLastName());
        user.setEmail(requestDto.getEmail());

        user.setPasswordHash(passwordEncoder.encode(requestDto.getPassword()));

        user.setRole("CLIENT");
        user.setActive(true);

        return userRepository.save(user);
    }

    @Transactional
    public void createPrivilegedUser(AdminUserCreateRequestDto request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalStateException("Użytkownik o podanym adresie e-mail już istnieje.");
        }
        UsersEntity user = new UsersEntity();
        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setEmail(request.getEmail());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setRole(request.getRole());
        user.setActive(true);
        userRepository.save(user);
    }

    @Transactional
    public void deactivateUser(Long userId, String adminEmail) {
        UsersEntity admin = userRepository.findByEmail(adminEmail)
                .filter(user -> "ADMIN".equals(user.getRole()) && user.isActive())
                .orElseThrow(() -> new ForbiddenException("Tylko aktywny administrator może wyłączać konta."));
        if (admin.getId().equals(userId)) {
            throw new IllegalStateException("Nie można wyłączyć własnego konta administratora.");
        }
        UsersEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("Nie znaleziono użytkownika."));
        if (!user.isActive()) {
            return;
        }
        user.setActive(false);
        AuditLogEntity auditLog = new AuditLogEntity();
        auditLog.setUsers(admin);
        auditLog.setAction("USER_DEACTIVATED");
        auditLog.setEntityName("USERS");
        auditLog.setEntityId(user.getId());
        auditLog.setDetails("Wyłączono konto: " + user.getEmail());
        auditLogRepository.save(auditLog);
    }

    /**
     * Klienci z co najmniej 3 obecnościami w 30 dniach i ważnym, opłaconym karnetem, od najaktywniejszego.
     */
    public List<ActiveClientResponseDto> getMostActiveClientsReport() {
        return userRepository.findMostActiveClients().stream()
                .map(row -> new ActiveClientResponseDto(row.getId(), row.getFirstName(), row.getLastName(), row.getTrainings30d()))
                .toList();
    }

    public List<UsersEntity> getTrainers() {
        return userRepository.findByRole("TRAINER").stream().filter(UsersEntity::isActive).collect(Collectors.toList());
    }

    public List<UsersEntity> getAllUsers() {
        return userRepository.findAll();
    }
}
