package com.smartcare.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.LocalDate;
import java.util.UUID;

/** Subset of the actual ePrescription response. No patient data is exposed by Pharmacy. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record PrescriptionSummary(UUID id, String reference, String status, LocalDate validUntil) {
}
