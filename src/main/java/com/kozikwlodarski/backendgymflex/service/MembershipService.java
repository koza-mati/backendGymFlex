package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.exception.NotFoundException;
import com.kozikwlodarski.backendgymflex.dto.request.PurchaseMembershipRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.MembershipResponseDto;
import com.kozikwlodarski.backendgymflex.entity.*;
import com.kozikwlodarski.backendgymflex.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MembershipService {
    private final MembershipRepository membershipRepository;
    private final MembershipTypeRepository membershipTypeRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final AuditLogRepository auditLogRepository;

    @Transactional(readOnly = true)
    public List<MembershipResponseDto> getMembershipsForUser(String email) {
        UsersEntity user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono zalogowanego użytkownika."));
        return membershipRepository.findByUsersId(user.getId()).stream().map(this::toResponse).toList();
    }

    /**
     * Karnety klientów dla administratora; {@code userId = null} oznacza wszystkich.
     */
    @Transactional(readOnly = true)
    public List<MembershipResponseDto> getAllMemberships(Long userId) {
        return membershipRepository.findAllWithClient(userId).stream().map(this::toResponse).toList();
    }

    private MembershipResponseDto toResponse(MembershipEntity membership) {
        return toResponse(membership, paymentRepository.findByMembershipEntityId(membership.getId()).orElse(null));
    }

    private MembershipResponseDto toResponse(MembershipEntity membership, PaymentsEntity payment) {
        MembershipResponseDto response = new MembershipResponseDto();
        response.setMembershipId(membership.getId());
        response.setUserId(membership.getUsers().getId());
        response.setClientFullName(membership.getUsers().getFirstName() + " " + membership.getUsers().getLastName());
        response.setClientEmail(membership.getUsers().getEmail());
        response.setMembershipTypeName(membership.getMembershipType().getName());
        response.setStartDate(membership.getStartDate());
        response.setEndDate(membership.getEndDate());
        response.setActive(membership.isActive());
        if (payment != null) {
            response.setPricePaid(payment.getAmount());
            response.setPaymentMethod(payment.getMethod());
            response.setPaymentStatus(payment.getStatus());
        }
        return response;
    }

    /**
     * T2 – zakup karnetu (WB.03). Karnet, płatność i wpis w dzienniku zapisują się razem albo wcale.
     * Wiersz klienta jest blokowany, żeby dwa równoległe zakupy nie dostały tej samej daty startu.
     */
    @Transactional
    public MembershipResponseDto purchaseMembership(PurchaseMembershipRequestDto requestDto, String email) {

        UsersEntity user = userRepository.findByEmailForUpdate(email)
                .orElseThrow(() -> new IllegalArgumentException("Nie znaleziono zalogowanego użytkownika."));

        MembershipTypeEntity type = membershipTypeRepository.findById(requestDto.getMembershipTypeId())
                .orElseThrow(() -> new NotFoundException("Nie znaleziono karnetu o ID: " + requestDto.getMembershipTypeId()));

        if (!type.isActive()) {
            throw new IllegalStateException("Wybrany typ karnetów nie jest obecnie dostępny w sprzedaży");
        }

        // jeśli klient ma jeszcze ważny karnet, nowy zaczyna się dzień po jego końcu
        LocalDate startDate = LocalDate.now();
        var latestEndDate = membershipRepository.findLatestEndDateForUser(user.getId());

        if (latestEndDate.isPresent() && latestEndDate.get().isAfter(startDate.minusDays(1))) {
            startDate = latestEndDate.get().plusDays(1);
        }

        LocalDate endDate = startDate.plusDays(type.getDurationDays() - 1);

        MembershipEntity membership = new MembershipEntity();
        membership.setUsers(user);
        membership.setMembershipType(type);
        membership.setStartDate(startDate);
        membership.setEndDate(endDate);
        membership.setActive(true);

        MembershipEntity savedMembership = membershipRepository.save(membership);

        // cena z dnia zakupu – późniejsza zmiana cennika nie zmienia historii płatności
        PaymentsEntity payment = new PaymentsEntity();
        payment.setMembershipEntity(savedMembership);
        payment.setAmount(type.getPrice());
        payment.setMethod(requestDto.getPaymentMethod());
        payment.setStatus("PAID"); // płatności są symulowane (WB.06)
        payment.setPaidAt(LocalDateTime.now());

        paymentRepository.save(payment);

        AuditLogEntity auditLog = new AuditLogEntity();
        auditLog.setUsers(user);
        auditLog.setAction("MEMBERSHIP_PURCHASED");
        auditLog.setEntityName("MEMBERSHIP");
        auditLog.setEntityId(savedMembership.getId());
        auditLog.setDetails("Zakupiono karnet: " + type.getName());

        auditLogRepository.save(auditLog);

        return toResponse(savedMembership, payment);
    }
}
