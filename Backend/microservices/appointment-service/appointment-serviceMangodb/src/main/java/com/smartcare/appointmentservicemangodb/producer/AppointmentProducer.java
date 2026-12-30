package com.smartcare.appointmentservicemangodb.producer;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.appointmentservicemangodb.config.RabbitMQConfig;
import com.smartcare.appointmentservicemangodb.event.AppointmentEvent;
import com.smartcare.appointmentservicemangodb.event.AppointmentEventType;
import com.smartcare.appointmentservicemangodb.model.Appointment;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessagePostProcessor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AppointmentProducer {

    private static final Logger logger = LoggerFactory.getLogger(AppointmentProducer.class);

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    public AppointmentProducer(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
    }

    public void sendNotification(AppointmentEventType type, Appointment appointment) {
        AppointmentEvent event = new AppointmentEvent(
                UUID.randomUUID().toString(),
                type,
                appointment.getId(),
                appointment.getPatientId(),
                appointment.getDateTime());
        try {
            String payload = objectMapper.writeValueAsString(event);
            MessagePostProcessor persistentMessage = message -> {
                message.getMessageProperties().setDeliveryMode(MessageDeliveryMode.PERSISTENT);
                message.getMessageProperties().setContentType("application/json");
                return message;
            };
            rabbitTemplate.convertAndSend("", RabbitMQConfig.APPOINTMENT_QUEUE, payload, persistentMessage);
            logger.info("Published appointment event {} for appointment {}", event.type(), event.appointmentId());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Could not serialize appointment event", exception);
        }
    }
}