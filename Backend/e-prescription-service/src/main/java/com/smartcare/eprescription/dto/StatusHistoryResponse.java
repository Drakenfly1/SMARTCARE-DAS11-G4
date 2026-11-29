package com.smartcare.eprescription.dto;

import com.smartcare.eprescription.domain.PrescriptionStatus;

import java.time.Instant;

public record StatusHistoryResponse(
        PrescriptionStatus oldStatus,
        PrescriptionStatus newStatus,
        String changedBy,
        Instant changedAt) {
}
