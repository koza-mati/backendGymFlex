package com.kozikwlodarski.backendgymflex.controller;

import com.kozikwlodarski.backendgymflex.dto.request.MembershipTypeRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.MembershipTypeResponseDto;
import com.kozikwlodarski.backendgymflex.service.MembershipTypeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/membership-types")
@RequiredArgsConstructor
public class MembershipTypeController {

    private final MembershipTypeService membershipTypeService;

    /**
     * Oferta klubu – tylko karnety, które są jeszcze w sprzedaży.
     */
    @GetMapping
    public ResponseEntity<List<MembershipTypeResponseDto>> getAllActiveTypes() {
        return ResponseEntity.ok(membershipTypeService.getAllActiveTypes());
    }

    @GetMapping("/{id}")
    public ResponseEntity<MembershipTypeResponseDto> getTypeById(@PathVariable Long id) {
        return ResponseEntity.ok(membershipTypeService.getTypeById(id));
    }

    @PostMapping
    public ResponseEntity<MembershipTypeResponseDto> createType(@Valid @RequestBody MembershipTypeRequestDto requestDto) {
        return new ResponseEntity<>(membershipTypeService.createType(requestDto), HttpStatus.CREATED);
    }

    /**
     * Zmiana ceny lub długości nie wpływa na sprzedane już karnety – płatność trzyma cenę z dnia zakupu.
     */
    @PutMapping("/{id}")
    public ResponseEntity<MembershipTypeResponseDto> updateType(@PathVariable Long id, @Valid @RequestBody MembershipTypeRequestDto requestDto) {
        return ResponseEntity.ok(membershipTypeService.updateType(id, requestDto));
    }

    /**
     * Wycofanie ze sprzedaży (is_active = false). Rekord zostaje, bo wskazują na niego sprzedane karnety.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivateType(@PathVariable Long id) {
        membershipTypeService.deActiveType(id);
        return ResponseEntity.noContent().build();
    }
}