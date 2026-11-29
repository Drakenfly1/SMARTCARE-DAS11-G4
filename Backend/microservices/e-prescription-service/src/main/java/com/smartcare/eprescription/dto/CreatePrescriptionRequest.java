package com.smartcare.eprescription.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

/** patientId est une chaine dans tous les contrats (Long, String ou UUID selon le service). */
public record CreatePrescriptionRequest(
        @NotBlank @Size(max = 64) String patientId,
        @Size(max = 64) String appointmentId,
        LocalDate validUntil,
        @Size(max = 1000) String notes,
        @NotEmpty @Valid List<ItemRequest> items) {
}
