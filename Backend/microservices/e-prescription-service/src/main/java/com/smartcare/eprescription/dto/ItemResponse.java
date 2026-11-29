package com.smartcare.eprescription.dto;

import java.util.UUID;

public record ItemResponse(
        UUID id,
        String medicationId,
        String medicationName,
        String dosage,
        String frequency,
        int durationDays,
        int quantity,
        String instructions) {
}
