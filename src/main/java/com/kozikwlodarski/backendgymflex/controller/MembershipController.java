package com.kozikwlodarski.backendgymflex.controller;

import com.kozikwlodarski.backendgymflex.dto.request.PurchaseMembershipRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.MembershipResponseDto;
import com.kozikwlodarski.backendgymflex.service.MembershipService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/memberships")
@RequiredArgsConstructor
public class MembershipController {

    private final MembershipService membershipService;

    /**
     * Karnety klientów dla administratora; {@code userId} zawęża listę do jednej osoby.
     */
    @GetMapping
    public ResponseEntity<List<MembershipResponseDto>> getAllMemberships(@RequestParam(required = false) Long userId) {
        return ResponseEntity.ok(membershipService.getAllMemberships(userId));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<MembershipResponseDto>> getMyMemberships(Principal principal) {
        return ResponseEntity.ok(membershipService.getMembershipsForUser(principal.getName()));
    }

    /**
     * T2 – zakup karnetu przez zalogowanego klienta. Szczegóły w {@link MembershipService#purchaseMembership}.
     */
    @PostMapping("/purchase")
    public ResponseEntity<MembershipResponseDto> purchaseMembership(@Valid @RequestBody PurchaseMembershipRequestDto requestDto, Principal principal) {
        MembershipResponseDto response = membershipService.purchaseMembership(requestDto, principal.getName());
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }
}
