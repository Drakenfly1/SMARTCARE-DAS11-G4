package com.smartcare.pharmacyservice.messaging;

import com.smartcare.pharmacyservice.model.Dispensation;
import java.time.Instant;

/** Flat JSON: the existing ePrescription listener reads root prescriptionId. */
public record PrescriptionDispensedEvent(String eventId, String type, String prescriptionId,
                                         Instant occurredAt) {
    public static PrescriptionDispensedEvent from(Dispensation d) {
        return new PrescriptionDispensedEvent(d.eventId(), "DISPENSED", d.id(), d.dispensedAt());
    }
}
