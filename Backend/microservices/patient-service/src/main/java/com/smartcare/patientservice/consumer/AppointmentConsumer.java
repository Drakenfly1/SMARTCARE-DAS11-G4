package com.smartcare.patientservice.consumer;

import com.smartcare.patientservice.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;

@Service
public class AppointmentConsumer {

    @RabbitListener(queues = RabbitMQConfig.APPOINTMENT_QUEUE)
    public void receiveNotification(String message) {
        System.out.println("===========================");
        System.out.println("    NEW NOTIFICATION       ");
        System.out.println("===========================");
        System.out.println(message);
        System.out.println("===========================");
    }
}