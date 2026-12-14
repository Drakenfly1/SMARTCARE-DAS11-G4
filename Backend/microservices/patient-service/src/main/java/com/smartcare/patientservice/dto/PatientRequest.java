package com.smartcare.patientservice.dto;

import com.smartcare.patientservice.model.Gender;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record PatientRequest(
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @NotNull @PastOrPresent LocalDate birthDate,
        @NotNull Gender gender,
        @Size(max = 30) String phone,
        @Email @Size(max = 254) String email,
        @Size(max = 500) String address,
        @NotBlank @Size(max = 50) String nationalId,
        @Size(max = 150) String insuranceProvider,
        @Size(max = 100) String insurancePolicyNumber
) {
}
