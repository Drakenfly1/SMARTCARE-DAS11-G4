package com.smartcare.patientservice.dto;

import com.smartcare.patientservice.model.AppointmentEventType;
import com.smartcare.patientservice.model.PatientNotification;

import java.time.LocalDateTime;

public record PatientNotificationResponse(
        Long id,
        String eventId,
        AppointmentEventType type,
        String appointmentId,
        LocalDateTime appointmentDateTime,
        LocalDateTime receivedAt
) {
    public static PatientNotificationResponse from(PatientNotification notification) {
        return new PatientNotificationResponse(
                notification.getId(),
                notification.getEventId(),
                notification.getType(),
                notification.getAppointmentId(),
                notification.getAppointmentDateTime(),
                notification.getReceivedAt()
        );
    }
}
