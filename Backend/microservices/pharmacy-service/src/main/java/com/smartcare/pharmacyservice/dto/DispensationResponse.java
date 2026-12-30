package com.smartcare.pharmacyservice.dto;

import com.smartcare.pharmacyservice.model.Dispensation;
import java.time.Instant;
import java.util.List;

public record DispensationResponse(
        String prescriptionId, String reference, String status, String performedBy,
        Instant dispensedAt, List<Dispensation.Item> items, String publicationStatus,
        Instant publishedAt) {
    public static DispensationResponse from(Dispensation d) {
        return new DispensationResponse(d.id(), d.reference(), "DISPENSED_LOCALLY",
                d.performedBy(), d.dispensedAt(), d.items(),
                d.publishedAt() == null ? "PENDING" : "PUBLISHED_TO_BROKER", d.publishedAt());
    }
}
