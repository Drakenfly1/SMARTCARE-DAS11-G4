package com.smartcare.patientservice.consumer;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.patientservice.config.RabbitMQConfig;
import com.smartcare.patientservice.dto.AppointmentEvent;
import com.smartcare.patientservice.service.PatientNotificationService;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;

@Service
public class AppointmentConsumer {

    private final ObjectMapper objectMapper;
    private final PatientNotificationService notificationService;

    public AppointmentConsumer(ObjectMapper objectMapper, PatientNotificationService notificationService) {
        this.objectMapper = objectMapper;
        this.notificationService = notificationService;
    }

    @RabbitListener(queues = RabbitMQConfig.APPOINTMENT_QUEUE)
    public void receiveNotification(String message) {
        try {
            notificationService.receive(objectMapper.readValue(message, AppointmentEvent.class));
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Invalid appointment event JSON", exception);
        }
    }
}