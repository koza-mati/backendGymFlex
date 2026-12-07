package com.kozikwlodarski.backendgymflex.dto;

import com.kozikwlodarski.backendgymflex.dto.request.FitnessClassRequestDto;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Komunikat walidacji formularza zajęć ma od razu mówić, którego pola dotyczy.
 */
class ValidationMessagesTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private static Set<String> messages(FitnessClassRequestDto dto) {
        return validator.validate(dto).stream().map(ConstraintViolation::getMessage).collect(Collectors.toSet());
    }

    @Test
    void emptyClassFormNamesEveryMissingField() {
        assertThat(messages(new FitnessClassRequestDto())).containsExactlyInAnyOrder(
                "Nazwa zajęć jest wymagana",
                "Limit miejsc jest wymagany",
                "Początek zajęć jest wymagany",
                "Koniec zajęć jest wymagany");
    }

    @Test
    void pastDatesAndZeroCapacityAreDescribed() {
        FitnessClassRequestDto dto = new FitnessClassRequestDto();
        dto.setTitle("Joga");
        dto.setMaxCapacity(0);
        dto.setStartTime(LocalDateTime.now().minusHours(2));
        dto.setEndTime(LocalDateTime.now().minusHours(1));

        assertThat(messages(dto)).containsExactlyInAnyOrder(
                "Limit miejsc musi być większy od zera",
                "Początek zajęć musi być w przyszłości",
                "Koniec zajęć musi być w przyszłości");
    }

    @Test
    void validClassFormHasNoViolations() {
        FitnessClassRequestDto dto = new FitnessClassRequestDto();
        dto.setTitle("Joga");
        dto.setMaxCapacity(10);
        dto.setStartTime(LocalDateTime.now().plusDays(1));
        dto.setEndTime(LocalDateTime.now().plusDays(1).plusHours(1));

        assertThat(messages(dto)).isEmpty();
    }
}
