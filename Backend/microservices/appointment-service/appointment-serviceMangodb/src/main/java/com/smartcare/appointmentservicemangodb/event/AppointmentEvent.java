package com.smartcare.appointmentservicemangodb.event;

import java.time.LocalDateTime;

public record AppointmentEvent(
        String eventId,
        AppointmentEventType type,
        String appointmentId,
        String patientId,
        LocalDateTime dateTime
) {
}
