package com.smartcare.patientservice.producer;

import org.springframework.amqp.rabbit.core.RabbitTemplate;

public class PatientProducer {
    private final RabbitTemplate rabbitTemplate;

    public PatientProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }
    public void sendNotification(String message) {
        rabbitTemplate.convertAndSend("appointmentQueue", message);
        System.out.println("Notification sent to RabbitMQ: " + message);
    }
}
