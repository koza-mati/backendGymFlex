package com.kozikwlodarski.backendgymflex.dto.response;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class ReservationResponseDto {
    private Long reservationId;
    private Long fitnessClassId;
    private Long userId;
    private String userFullName;
    private String trainerFullName;
    private String className;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private String status;
}