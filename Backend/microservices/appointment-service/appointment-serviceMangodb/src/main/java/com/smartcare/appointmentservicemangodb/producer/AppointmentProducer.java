package com.smartcare.appointmentservicemangodb.producer;

import com.smartcare.appointmentservicemangodb.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.stereotype.Service;

@Service
@RefreshScope
public class AppointmentProducer {

    private final RabbitTemplate rabbitTemplate;

    @Value("${smartcare.notification.prefix:New appointment}")
    private String prefix;

    public AppointmentProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void sendNotification(String message) {
        String fullMessage = prefix + ": " + message;
        rabbitTemplate.convertAndSend(RabbitMQConfig.APPOINTMENT_QUEUE, fullMessage);
        System.out.println("Notification sent to RabbitMQ: " + fullMessage);
    }
}