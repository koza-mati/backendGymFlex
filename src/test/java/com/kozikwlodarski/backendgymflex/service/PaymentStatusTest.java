package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.dto.response.PaymentResponseDto;
import com.kozikwlodarski.backendgymflex.entity.AuditLogEntity;
import com.kozikwlodarski.backendgymflex.entity.MembershipEntity;
import com.kozikwlodarski.backendgymflex.entity.MembershipTypeEntity;
import com.kozikwlodarski.backendgymflex.entity.PaymentsEntity;
import com.kozikwlodarski.backendgymflex.entity.UsersEntity;
import com.kozikwlodarski.backendgymflex.repository.AuditLogRepository;
import com.kozikwlodarski.backendgymflex.repository.PaymentRepository;
import com.kozikwlodarski.backendgymflex.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Administrator może zmienić status płatności tylko w dozwolony sposób, a każda zmiana trafia do dziennika.
 */
@ExtendWith(MockitoExtension.class)
class PaymentStatusTest {

    private static final String ADMIN_EMAIL = "admin@gymflex.local";

    @Mock private PaymentRepository paymentRepository;
    @Mock private UserRepository userRepository;
    @Mock private AuditLogRepository auditLogRepository;

    @InjectMocks private PaymentService paymentService;

    private PaymentsEntity payment;

    @BeforeEach
    void setUp() {
        UsersEntity client = new UsersEntity();
        client.setFirstName("Katarzyna");
        client.setLastName("Kowalska");
        MembershipTypeEntity type = new MembershipTypeEntity();
        type.setName("Miesięczny");
        MembershipEntity membership = new MembershipEntity();
        membership.setId(5L);
        membership.setUsers(client);
        membership.setMembershipType(type);

        payment = new PaymentsEntity();
        payment.setId(7L);
        payment.setMembershipEntity(membership);
        payment.setAmount(new BigDecimal("149.00"));
        payment.setMethod("CARD");
        when(paymentRepository.findById(7L)).thenReturn(Optional.of(payment));
    }

    @ParameterizedTest
    @CsvSource({"PENDING,PAID", "PENDING,FAILED", "FAILED,PAID", "PAID,REFUNDED"})
    void allowedTransitionChangesStatusAndWritesAuditLog(String from, String to) {
        payment.setStatus(from);
        if ("PAID".equals(from)) {
            payment.setPaidAt(LocalDateTime.now().minusDays(3));
        }
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.of(new UsersEntity()));

        PaymentResponseDto response = paymentService.changeStatus(7L, to, ADMIN_EMAIL);

        assertThat(response.getStatus()).isEqualTo(to);
        assertThat(response.getClientFullName()).isEqualTo("Katarzyna Kowalska");
        assertThat(response.getMembershipTypeName()).isEqualTo("Miesięczny");
        assertThat(payment.getPaidAt() != null).isEqualTo("PAID".equals(to) || "PAID".equals(from));
        ArgumentCaptor<AuditLogEntity> audit = ArgumentCaptor.forClass(AuditLogEntity.class);
        verify(auditLogRepository).save(audit.capture());
        assertThat(audit.getValue().getAction()).isEqualTo("PAYMENT_STATUS_CHANGED");
    }

    @ParameterizedTest
    @CsvSource({"PAID,FAILED", "PAID,PENDING", "REFUNDED,PAID", "FAILED,REFUNDED", "PAID,PAID"})
    void forbiddenTransitionIsRejected(String from, String to) {
        payment.setStatus(from);

        assertThatThrownBy(() -> paymentService.changeStatus(7L, to, ADMIN_EMAIL))
                .isInstanceOf(IllegalStateException.class);
        assertThat(payment.getStatus()).isEqualTo(from);
        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void refundKeepsOriginalPaymentDate() {
        LocalDateTime paidAt = LocalDateTime.of(2026, 11, 2, 12, 5);
        payment.setStatus("PAID");
        payment.setPaidAt(paidAt);
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.of(new UsersEntity()));

        paymentService.changeStatus(7L, "REFUNDED", ADMIN_EMAIL);

        assertThat(payment.getStatus()).isEqualTo("REFUNDED");
        assertThat(payment.getPaidAt()).isEqualTo(paidAt);
    }

    @Test
    void failedPaymentHasNoPaymentDate() {
        payment.setStatus("PENDING");
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.of(new UsersEntity()));

        paymentService.changeStatus(7L, "FAILED", ADMIN_EMAIL);

        assertThat(payment.getPaidAt()).isNull();
    }

    @Test
    void refundRequiresPaidPayment() {
        payment.setStatus("PENDING");

        assertThatThrownBy(() -> paymentService.changeStatus(7L, "REFUNDED", ADMIN_EMAIL))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("opłaconej");
    }
}
