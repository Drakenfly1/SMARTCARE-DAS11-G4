package com.smartcare.eprescription.dto;

import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdatePrescriptionRequest(
        LocalDate validUntil,
        @Size(max = 1000) String notes) {
}
