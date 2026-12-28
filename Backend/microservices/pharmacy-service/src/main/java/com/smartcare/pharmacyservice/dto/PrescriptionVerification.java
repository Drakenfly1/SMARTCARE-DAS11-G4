package com.smartcare.pharmacyservice.dto;

import java.time.LocalDate;
import java.util.UUID;

/** Checks the remote status/date only; not an authorization to dispense. */
public record PrescriptionVerification(UUID prescriptionId, String reference, String status,
                                       LocalDate validUntil, boolean issuedAndNotExpired) {
}
