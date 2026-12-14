package com.smartcare.patientservice.dto;

import com.smartcare.patientservice.model.Gender;
import com.smartcare.patientservice.model.Patient;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record PatientResponse(
        Long id,
        String firstName,
        String lastName,
        LocalDate birthDate,
        Gender gender,
        String phone,
        String email,
        String address,
        String nationalId,
        String insuranceProvider,
        String insurancePolicyNumber,
        LocalDateTime createdAt
) {
    public static PatientResponse from(Patient patient) {
        return new PatientResponse(
                patient.getId(),
                patient.getFirstName(),
                patient.getLastName(),
                patient.getBirthDate(),
                patient.getGender(),
                patient.getPhone(),
                patient.getEmail(),
                patient.getAddress(),
                patient.getNationalId(),
                patient.getInsuranceProvider(),
                patient.getInsurancePolicyNumber(),
                patient.getCreatedAt()
        );
    }
}
