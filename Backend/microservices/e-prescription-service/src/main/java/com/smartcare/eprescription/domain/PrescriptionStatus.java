package com.smartcare.eprescription.domain;

/**
 * Cycle de vie : DRAFT -> ISSUED ; DRAFT ou ISSUED -> CANCELLED ;
 * ISSUED -> DISPENSED (evenement pharmacie) ; ISSUED -> EXPIRED (validUntil depassee).
 */
public enum PrescriptionStatus {
    DRAFT, ISSUED, CANCELLED, DISPENSED, EXPIRED;

    public boolean canTransitionTo(PrescriptionStatus target) {
        return switch (this) {
            case DRAFT -> target == ISSUED || target == CANCELLED;
            case ISSUED -> target == DISPENSED || target == EXPIRED || target == CANCELLED;
            default -> false;
        };
    }
}
