package com.smartcare.pharmacyservice.messaging;

import com.smartcare.pharmacyservice.model.Stock;
import java.time.Instant;
import java.util.UUID;

/** Contains stock data only; no patient or user details. */
public record StockEvent(String eventId, String type, String stockId, String medicationId,
                         int quantity, int minimumQuantity, boolean lowStock, Instant occurredAt) {
    public static StockEvent of(String type, Stock stock) {
        return new StockEvent(UUID.randomUUID().toString(), type, stock.getId(),
                stock.getMedicationId(), stock.getQuantity(), stock.getMinimumQuantity(),
                stock.getQuantity() <= stock.getMinimumQuantity(), Instant.now());
    }
}
