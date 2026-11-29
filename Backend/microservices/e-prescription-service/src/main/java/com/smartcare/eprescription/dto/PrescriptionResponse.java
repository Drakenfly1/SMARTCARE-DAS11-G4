package com.smartcare.eprescription.dto;

import com.smartcare.eprescription.domain.PrescriptionStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record PrescriptionResponse(
        UUID id,
        String reference,
        String patientId,
        String doctorId,
        String appointmentId,
        PrescriptionStatus status,
        Instant issuedAt,
        LocalDate validUntil,
        String notes,
        Instant createdAt,
        Instant updatedAt,
        List<ItemResponse> items) {
}
