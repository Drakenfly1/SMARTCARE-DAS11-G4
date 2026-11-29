package com.smartcare.eprescription.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ItemRequest(
        @NotBlank @Size(max = 64) String medicationId,
        @NotBlank @Size(max = 200) String medicationName,
        @NotBlank @Size(max = 100) String dosage,
        @NotBlank @Size(max = 100) String frequency,
        @NotNull @Positive Integer durationDays,
        @NotNull @Positive Integer quantity,
        @Size(max = 500) String instructions) {
}
