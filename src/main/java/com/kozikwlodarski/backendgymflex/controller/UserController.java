package com.kozikwlodarski.backendgymflex.controller;

import com.kozikwlodarski.backendgymflex.dto.request.AdminUserCreateRequestDto;
import com.kozikwlodarski.backendgymflex.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    /**
     * Konto trenera albo administratora zakłada administrator (WF.02).
     * Klienci rejestrują się sami przez {@code /api/auth/register}.
     */
    @PostMapping
    public ResponseEntity<Void> createPrivilegedUser(@Valid @RequestBody AdminUserCreateRequestDto request) {
        userService.createPrivilegedUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @DeleteMapping("/{userId}")
    public ResponseEntity<Void> deactivateUser(@PathVariable Long userId, java.security.Principal principal) {
        userService.deactivateUser(userId, principal.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/trainers")
    public ResponseEntity<List<com.kozikwlodarski.backendgymflex.dto.response.UserProfileResponseDto>> getTrainers() {
        return ResponseEntity.ok(userService.getTrainers().stream().map(user -> {
            var dto = new com.kozikwlodarski.backendgymflex.dto.response.UserProfileResponseDto();
            dto.setId(user.getId());
            dto.setFirstName(user.getFirstName());
            dto.setLastName(user.getLastName());
            dto.setEmail(user.getEmail());
            dto.setRole(user.getRole());
            return dto;
        }).toList());
    }

    @GetMapping("/admin")
    public ResponseEntity<List<com.kozikwlodarski.backendgymflex.dto.response.UserProfileResponseDto>> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers().stream().map(user -> {
            var dto = new com.kozikwlodarski.backendgymflex.dto.response.UserProfileResponseDto();
            dto.setId(user.getId());
            dto.setFirstName(user.getFirstName());
            dto.setLastName(user.getLastName());
            dto.setEmail(user.getEmail());
            dto.setRole(user.getRole());
            dto.setActive(user.isActive());
            return dto;
        }).toList());
    }

    /**
     * Raport: klienci z ważnym karnetem i co najmniej 3 obecnościami w ostatnich 30 dniach.
     */
    @GetMapping("/report/most-active")
    public ResponseEntity<List<com.kozikwlodarski.backendgymflex.dto.response.ActiveClientResponseDto>> getMostActiveClientsReport() {
        return ResponseEntity.ok(userService.getMostActiveClientsReport());
    }
}
