package com.kozikwlodarski.backendgymflex.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class AdminUserCreateRequestDto {
    @NotBlank(message = "Imię jest wymagane")
    @Size(max = 50, message = "Imię może mieć najwyżej 50 znaków")
    private String firstName;
    @NotBlank(message = "Nazwisko jest wymagane")
    @Size(max = 50, message = "Nazwisko może mieć najwyżej 50 znaków")
    private String lastName;
    @NotBlank(message = "E-mail jest wymagany")
    @Email(message = "Nieprawidłowy format adresu e-mail")
    @Size(max = 100, message = "E-mail może mieć najwyżej 100 znaków")
    private String email;
    @NotBlank(message = "Hasło jest wymagane")
    @Size(min = 8, max = 72, message = "Hasło musi mieć od 8 do 72 znaków")
    private String password;
    @Pattern(regexp = "TRAINER|ADMIN", message = "Rola musi być TRAINER albo ADMIN")
    @NotBlank(message = "Rola jest wymagana")
    private String role;
}
