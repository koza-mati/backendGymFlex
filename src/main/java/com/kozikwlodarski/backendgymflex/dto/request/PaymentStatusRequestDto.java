package com.kozikwlodarski.backendgymflex.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class PaymentStatusRequestDto {
    @NotBlank(message = "Status jest wymagany")
    @Pattern(regexp = "PENDING|PAID|FAILED|REFUNDED", message = "Nieobsługiwany status płatności")
    private String status;
}
