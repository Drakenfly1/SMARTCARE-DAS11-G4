package com.smartcare.pharmacyservice.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;
import java.util.List;

/**
 * One full dispensation per prescription, enforced by MongoDB's unique _id.
 * This document is also the transactional outbox: publishedAt == null means pending.
 * A confirmed publication is not proof of consumption by ePrescription.
 */
@Document(collection = "dispensations")
public record Dispensation(
        @Id String id,
        String reference,
        String performedBy,
        Instant dispensedAt,
        List<Item> items,
        String eventId,
        Instant publishedAt) {

    public record Item(String medicationId, int quantity) {}
}
