package com.smartcare.pharmacyservice.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class RabbitMQConfig {
    public static final String EXCHANGE = "smartcare.events";
    public static final String STOCK_QUEUE = "pharmacy.stock.events";
    public static final String STOCK_PATTERN = "pharmacy.stock.#";
    public static final String DISPENSED_KEY = "pharmacy.prescription.dispensed";

    @Bean
    TopicExchange smartcareExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    @Bean
    Queue pharmacyStockQueue() {
        return QueueBuilder.durable(STOCK_QUEUE).build();
    }

    @Bean
    Binding pharmacyStockBinding(@Qualifier("pharmacyStockQueue") Queue queue,
                                 @Qualifier("smartcareExchange") TopicExchange exchange) {
        return BindingBuilder.bind(queue).to(exchange).with(STOCK_PATTERN);
    }
}
