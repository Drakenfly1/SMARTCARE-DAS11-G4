package com.smartcare.patientservice.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "patient_notifications", indexes = {
        @Index(name = "idx_notification_patient_received", columnList = "patient_id, received_at")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_notification_event_id", columnNames = "event_id")
})
public class PatientNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, length = 36)
    private String eventId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private AppointmentEventType type;

    @Column(name = "appointment_id", nullable = false, length = 100)
    private String appointmentId;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "appointment_date_time", nullable = false)
    private LocalDateTime appointmentDateTime;

    @Column(name = "received_at", nullable = false, updatable = false)
    private LocalDateTime receivedAt;

    protected PatientNotification() {
    }

    public PatientNotification(
            String eventId,
            AppointmentEventType type,
            String appointmentId,
            Long patientId,
            LocalDateTime appointmentDateTime
    ) {
        this.eventId = eventId;
        this.type = type;
        this.appointmentId = appointmentId;
        this.patientId = patientId;
        this.appointmentDateTime = appointmentDateTime;
    }

    @PrePersist
    void setReceivedAt() {
        if (receivedAt == null) {
            receivedAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public String getEventId() {
        return eventId;
    }

    public AppointmentEventType getType() {
        return type;
    }

    public String getAppointmentId() {
        return appointmentId;
    }

    public Long getPatientId() {
        return patientId;
    }

    public LocalDateTime getAppointmentDateTime() {
        return appointmentDateTime;
    }

    public LocalDateTime getReceivedAt() {
        return receivedAt;
    }
}
