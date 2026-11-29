package com.smartcare.eprescription.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/** Tracabilite medico-legale : une ligne par changement de statut. */
@Entity
@Table(name = "prescription_status_history", indexes = {
        @Index(name = "idx_history_prescription", columnList = "prescription_id")
})
public class PrescriptionStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "prescription_id", nullable = false)
    private UUID prescriptionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "old_status", length = 20)
    private PrescriptionStatus oldStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", nullable = false, length = 20)
    private PrescriptionStatus newStatus;

    @Column(name = "changed_by", nullable = false, length = 64)
    private String changedBy;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected PrescriptionStatusHistory() {
    }

    public PrescriptionStatusHistory(UUID prescriptionId, PrescriptionStatus oldStatus,
                                     PrescriptionStatus newStatus, String changedBy) {
        this.prescriptionId = prescriptionId;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.changedBy = changedBy;
        this.changedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPrescriptionId() { return prescriptionId; }
    public PrescriptionStatus getOldStatus() { return oldStatus; }
    public PrescriptionStatus getNewStatus() { return newStatus; }
    public String getChangedBy() { return changedBy; }
    public Instant getChangedAt() { return changedAt; }
}
