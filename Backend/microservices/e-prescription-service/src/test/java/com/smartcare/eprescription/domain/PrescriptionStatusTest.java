package com.smartcare.eprescription.domain;

import org.junit.jupiter.api.Test;

import static com.smartcare.eprescription.domain.PrescriptionStatus.CANCELLED;
import static com.smartcare.eprescription.domain.PrescriptionStatus.DISPENSED;
import static com.smartcare.eprescription.domain.PrescriptionStatus.DRAFT;
import static com.smartcare.eprescription.domain.PrescriptionStatus.EXPIRED;
import static com.smartcare.eprescription.domain.PrescriptionStatus.ISSUED;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PrescriptionStatusTest {

    @Test
    void draftCanBeIssuedOrCancelled() {
        assertTrue(DRAFT.canTransitionTo(ISSUED));
        assertTrue(DRAFT.canTransitionTo(CANCELLED));
        assertFalse(DRAFT.canTransitionTo(DISPENSED));
        assertFalse(DRAFT.canTransitionTo(EXPIRED));
    }

    @Test
    void issuedCanBeDispensedExpiredOrCancelled() {
        assertTrue(ISSUED.canTransitionTo(DISPENSED));
        assertTrue(ISSUED.canTransitionTo(EXPIRED));
        assertTrue(ISSUED.canTransitionTo(CANCELLED));
        assertFalse(ISSUED.canTransitionTo(DRAFT));
    }

    @Test
    void terminalStatusesCannotChange() {
        for (PrescriptionStatus terminal : new PrescriptionStatus[] {CANCELLED, DISPENSED, EXPIRED}) {
            for (PrescriptionStatus target : PrescriptionStatus.values()) {
                assertFalse(terminal.canTransitionTo(target));
            }
        }
    }
}
