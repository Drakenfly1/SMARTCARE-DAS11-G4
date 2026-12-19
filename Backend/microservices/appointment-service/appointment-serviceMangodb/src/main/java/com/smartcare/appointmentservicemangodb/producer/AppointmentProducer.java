package com.smartcare.appointmentservicemangodb.producer;

import com.smartcare.appointmentservicemangodb.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

@Service
public class AppointmentProducer {

    private final RabbitTemplate rabbitTemplate;

    public AppointmentProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void sendNotification(String message) {
        rabbitTemplate.convertAndSend(RabbitMQConfig.APPOINTMENT_QUEUE, message);
        System.out.println("Notification sent to RabbitMQ: " + message);
    }
}