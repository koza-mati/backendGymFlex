package com.kozikwlodarski.backendgymflex.dto.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class FitnessClassRequestDto {
    @NotBlank(message = "Nazwa zajęć jest wymagana")
    @Size(max = 100, message = "Nazwa zajęć może mieć najwyżej 100 znaków")
    private String title;
    @NotNull(message = "Limit miejsc jest wymagany")
    @Positive(message = "Limit miejsc musi być większy od zera")
    private Integer maxCapacity;
    @NotNull(message = "Początek zajęć jest wymagany")
    @Future(message = "Początek zajęć musi być w przyszłości")
    private LocalDateTime startTime;
    @NotNull(message = "Koniec zajęć jest wymagany")
    @Future(message = "Koniec zajęć musi być w przyszłości")
    private LocalDateTime endTime;
    private Long trainerId;
}
