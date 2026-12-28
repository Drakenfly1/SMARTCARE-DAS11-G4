package com.smartcare.pharmacyservice.producer;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.pharmacyservice.config.NotificationSettings;
import com.smartcare.pharmacyservice.config.RabbitMQConfig;
import com.smartcare.pharmacyservice.messaging.StockEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

@Component
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class PharmacyEventPublisher {
    private static final Logger log = LoggerFactory.getLogger(PharmacyEventPublisher.class);
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper mapper;
    private final NotificationSettings settings;

    public PharmacyEventPublisher(RabbitTemplate rabbitTemplate, ObjectMapper mapper,
                                  NotificationSettings settings) {
        this.rabbitTemplate = rabbitTemplate;
        this.mapper = mapper;
        this.settings = settings;
    }

    // Existing stock movement updates publish only after commit. Creation saves before publishing.
    // This is a best-effort notification, not a transactional outbox.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publish(StockEvent event) {
        String key = switch (event.type()) {
            case "CREATED" -> "pharmacy.stock.created";
            case "EXIT" -> event.lowStock() ? "pharmacy.stock.low" : "pharmacy.stock.movement";
            default -> "pharmacy.stock.movement";
        };
        try {
            byte[] body = mapper.writeValueAsBytes(Map.of("event", event, "prefix", settings.getPrefix()));
            Message message = MessageBuilder.withBody(body)
                    .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                    .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                    .setMessageId(event.eventId()).build();
            rabbitTemplate.send(RabbitMQConfig.EXCHANGE, key, message);
        } catch (AmqpException | JsonProcessingException failure) {
            log.warn("Stock event {} could not be published ({})", event.eventId(),
                    failure.getClass().getSimpleName());
        }
    }
}
