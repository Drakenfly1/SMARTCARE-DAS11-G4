package com.smartcare.eprescription.messaging;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Exchange topic unique "smartcare.events" ; actif si smartcare.messaging.enabled=true. */
@Configuration
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class RabbitConfig {

    public static final String EXCHANGE = "smartcare.events";
    public static final String DISPENSED_QUEUE = "e-prescription.dispensed";
    public static final String DISPENSED_KEY = "pharmacy.prescription.dispensed";

    @Bean
    TopicExchange smartcareExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    @Bean
    Queue dispensedQueue() {
        return QueueBuilder.durable(DISPENSED_QUEUE).build();
    }

    @Bean
    Binding dispensedBinding(Queue dispensedQueue, TopicExchange smartcareExchange) {
        return BindingBuilder.bind(dispensedQueue).to(smartcareExchange).with(DISPENSED_KEY);
    }
}
