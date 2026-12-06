package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.dto.request.PurchaseMembershipRequestDto;
import com.kozikwlodarski.backendgymflex.dto.response.MembershipResponseDto;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.entity.MembershipEntity;
import com.kozikwlodarski.backendgymflex.entity.MembershipTypeEntity;
import com.kozikwlodarski.backendgymflex.entity.PaymentsEntity;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.MembershipRepository;
import com.kozikwlodarski.backendgymflex.repository.MembershipTypeRepository;
import com.kozikwlodarski.backendgymflex.repository.PaymentRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * T2 (WB.03, WF.11, WNF.08): daty kolejnych karnetów się nie nakładają, płatność ma cenę z dnia zakupu,
 * a zakup trafia do dziennika.
 */
@ExtendWith(MockitoExtension.class)
class MembershipServiceTest {

    private static final String EMAIL = "kasia@gymflex.local";

    @Mock private MembershipRepository membershipRepository;
    @Mock private MembershipTypeRepository membershipTypeRepository;
    @Mock private UserRepository userRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private AuditLogRepository auditLogRepository;

    @InjectMocks private MembershipService membershipService;

    private UsersEntity client;
    private MembershipTypeEntity monthly;
    private PurchaseMembershipRequestDto request;

    @BeforeEach
    void setUp() {
        client = new UsersEntity();
        client.setId(3L);
        client.setEmail(EMAIL);

        monthly = new MembershipTypeEntity();
        monthly.setId(1L);
        monthly.setName("Miesięczny");
        monthly.setPrice(new BigDecimal("149.00"));
        monthly.setDurationDays(30);
        monthly.setActive(true);

        request = new PurchaseMembershipRequestDto();
        request.setMembershipTypeId(1L);
        request.setPaymentMethod("CARD");
    }

    private void purchaseIsPossible(Optional<LocalDate> latestPaidEndDate) {
        when(userRepository.findByEmailForUpdate(EMAIL)).thenReturn(Optional.of(client));
        when(membershipTypeRepository.findById(1L)).thenReturn(Optional.of(monthly));
        when(membershipRepository.findLatestEndDateForUser(3L)).thenReturn(latestPaidEndDate);
        when(membershipRepository.save(any(MembershipEntity.class))).thenAnswer(invocation -> {
            MembershipEntity saved = invocation.getArgument(0);
            saved.setId(50L);
            return saved;
        });
    }

    @Test
    void firstMembershipStartsTodayAndLastsDurationDays() {
        purchaseIsPossible(Optional.empty());

        MembershipResponseDto response = membershipService.purchaseMembership(request, EMAIL);

        assertThat(response.getStartDate()).isEqualTo(LocalDate.now());
        assertThat(response.getEndDate()).isEqualTo(LocalDate.now().plusDays(29));
        assertThat(response.getClientEmail()).isEqualTo(EMAIL);
        assertThat(response.getPricePaid()).isEqualByComparingTo("149.00");
        assertThat(response.getPaymentMethod()).isEqualTo("CARD");
        assertThat(response.getPaymentStatus()).isEqualTo("PAID");
    }

    @Test
    void nextMembershipStartsDayAfterCurrentOneEnds() {
        LocalDate currentEnd = LocalDate.now().plusDays(10);
        purchaseIsPossible(Optional.of(currentEnd));

        MembershipResponseDto response = membershipService.purchaseMembership(request, EMAIL);

        assertThat(response.getStartDate()).isEqualTo(currentEnd.plusDays(1));
        assertThat(response.getEndDate()).isEqualTo(currentEnd.plusDays(30));
    }

    @Test
    void membershipEndingTodayIsFollowedByOneStartingTomorrow() {
        purchaseIsPossible(Optional.of(LocalDate.now()));

        MembershipResponseDto response = membershipService.purchaseMembership(request, EMAIL);

        assertThat(response.getStartDate()).isEqualTo(LocalDate.now().plusDays(1));
    }

    @Test
    void expiredMembershipDoesNotDelayNewOne() {
        purchaseIsPossible(Optional.of(LocalDate.now().minusDays(5)));

        MembershipResponseDto response = membershipService.purchaseMembership(request, EMAIL);

        assertThat(response.getStartDate()).isEqualTo(LocalDate.now());
    }

    @Test
    void savesPaidPaymentWithPriceAtPurchaseTimeAndAuditLog() {
        purchaseIsPossible(Optional.empty());

        membershipService.purchaseMembership(request, EMAIL);

        ArgumentCaptor<PaymentsEntity> payment = ArgumentCaptor.forClass(PaymentsEntity.class);
        verify(paymentRepository).save(payment.capture());
        assertThat(payment.getValue().getAmount()).isEqualByComparingTo("149.00");
        assertThat(payment.getValue().getMethod()).isEqualTo("CARD");
        assertThat(payment.getValue().getStatus()).isEqualTo("PAID");
        assertThat(payment.getValue().getPaidAt()).isNotNull();
        assertThat(payment.getValue().getMembershipEntity().getId()).isEqualTo(50L);

        ArgumentCaptor<AuditLogEntity> audit = ArgumentCaptor.forClass(AuditLogEntity.class);
        verify(auditLogRepository).save(audit.capture());
        assertThat(audit.getValue().getAction()).isEqualTo("MEMBERSHIP_PURCHASED");
        assertThat(audit.getValue().getEntityName()).isEqualTo("MEMBERSHIP");
        assertThat(audit.getValue().getEntityId()).isEqualTo(50L);
    }

    @Test
    void locksClientRowToPreventOverlappingPurchases() {
        purchaseIsPossible(Optional.empty());

        membershipService.purchaseMembership(request, EMAIL);

        verify(userRepository).findByEmailForUpdate(EMAIL);
        verify(userRepository, never()).findByEmail(any());
    }

    @Test
    void rejectsInactiveMembershipType() {
        monthly.setActive(false);
        when(userRepository.findByEmailForUpdate(EMAIL)).thenReturn(Optional.of(client));
        when(membershipTypeRepository.findById(1L)).thenReturn(Optional.of(monthly));

        assertThatThrownBy(() -> membershipService.purchaseMembership(request, EMAIL))
                .isInstanceOf(IllegalStateException.class);
        verify(membershipRepository, never()).save(any());
        verify(paymentRepository, never()).save(any());
    }
}
