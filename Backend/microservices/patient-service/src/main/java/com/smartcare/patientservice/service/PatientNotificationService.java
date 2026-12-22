package com.smartcare.patientservice.service;

import com.smartcare.patientservice.dto.AppointmentEvent;
import com.smartcare.patientservice.dto.PatientNotificationResponse;
import com.smartcare.patientservice.exception.PatientNotFoundException;
import com.smartcare.patientservice.model.PatientNotification;
import com.smartcare.patientservice.repository.PatientNotificationRepository;
import com.smartcare.patientservice.repository.PatientRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PatientNotificationService {

    private static final Logger logger = LoggerFactory.getLogger(PatientNotificationService.class);

    private final PatientNotificationRepository notificationRepository;
    private final PatientRepository patientRepository;

    public PatientNotificationService(
            PatientNotificationRepository notificationRepository,
            PatientRepository patientRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.patientRepository = patientRepository;
    }

    @Transactional
    public void receive(AppointmentEvent event) {
        if (event == null
                || isBlank(event.eventId())
                || event.type() == null
                || isBlank(event.appointmentId())
                || isBlank(event.patientId())
                || event.dateTime() == null) {
            throw new IllegalArgumentException("Appointment event is missing required fields");
        }

        long patientId;
        try {
            patientId = Long.parseLong(event.patientId());
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException("Appointment event patientId must be a number", exception);
        }
        if (patientId < 1) {
            throw new IllegalArgumentException("Appointment event patientId must be positive");
        }

        if (notificationRepository.existsByEventId(event.eventId())) {
            logger.info("Ignoring duplicate appointment event {}", event.eventId());
            return;
        }
        if (!patientRepository.existsById(patientId)) {
            throw new PatientNotFoundException(patientId);
        }

        notificationRepository.save(new PatientNotification(
                event.eventId(),
                event.type(),
                event.appointmentId(),
                patientId,
                event.dateTime()));
        logger.info("Stored {} notification for patient {}", event.type(), patientId);
    }

    @Transactional(readOnly = true)
    public Page<PatientNotificationResponse> findByPatient(Long patientId, Pageable pageable) {
        if (!patientRepository.existsById(patientId)) {
            throw new PatientNotFoundException(patientId);
        }
        return notificationRepository.findByPatientIdOrderByReceivedAtDesc(patientId, pageable)
                .map(PatientNotificationResponse::from);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
