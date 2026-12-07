package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.dto.request.MembershipTypeRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.MembershipTypeResponseDto;
import com.kozikwlodarski.backendgymflex.entity.MembershipTypeEntity;
import com.kozikwlodarski.backendgymflex.repository.MembershipTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MembershipTypeService {

    private final MembershipTypeRepository membershipTypeRepository;

    private MembershipTypeResponseDto mapToResponseDto(MembershipTypeEntity entity) {
        MembershipTypeResponseDto dto = new MembershipTypeResponseDto();
        dto.setId(entity.getId());
        dto.setName(entity.getName());
        dto.setPrice(entity.getPrice());
        dto.setDurationDays(entity.getDurationDays());
        dto.setActive(entity.isActive());
        return dto;
    }

    public List<MembershipTypeResponseDto> getAllActiveTypes() {
        return membershipTypeRepository.findAllByIsActiveTrue().stream().map(this::mapToResponseDto).collect(Collectors.toList());
    }

    public MembershipTypeResponseDto getTypeById(Long id) {
        MembershipTypeEntity entity = membershipTypeRepository.findById(id).orElseThrow(() -> new NotFoundException("Typ karnetu o ID " + id + " nie istnieje"));
        return mapToResponseDto(entity);
    }

    @Transactional
    public MembershipTypeResponseDto createType(MembershipTypeRequestDto requestDto) {
        MembershipTypeEntity entity = new MembershipTypeEntity();
        entity.setName(requestDto.getName());
        entity.setPrice(requestDto.getPrice());
        entity.setDurationDays(requestDto.getDurationDays());
        entity.setActive(true);

        MembershipTypeEntity savedEntity = membershipTypeRepository.save(entity);

        return mapToResponseDto(savedEntity);
    }

    @Transactional
    public MembershipTypeResponseDto updateType(Long id, MembershipTypeRequestDto requestDto) {
        MembershipTypeEntity entity = membershipTypeRepository.findById(id).orElseThrow(() -> new NotFoundException("Typ karnetu o ID " + id + " nie istnieje!"));
        entity.setName(requestDto.getName());
        entity.setPrice(requestDto.getPrice());
        entity.setDurationDays(requestDto.getDurationDays());

        // bez save(): Hibernate sam zapisze zmiany zarządzanej encji przy commicie
        return mapToResponseDto(entity);
    }

    /**
     * Wycofanie ze sprzedaży zamiast usuwania – sprzedane karnety nadal wskazują na ten typ.
     */
    @Transactional
    public void deActiveType(Long id) {
        MembershipTypeEntity entity = membershipTypeRepository.findById(id).orElseThrow(() -> new NotFoundException("Typ karnetu o ID " + id + " nie istnieje"));
        entity.setActive(false);
    }
}