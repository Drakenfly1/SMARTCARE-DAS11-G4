package com.smartcare.patientservice.dto;

import com.smartcare.patientservice.model.AppointmentEventType;

import java.time.LocalDateTime;

public record AppointmentEvent(
        String eventId,
        AppointmentEventType type,
        String appointmentId,
        String patientId,
        LocalDateTime dateTime
) {
}
