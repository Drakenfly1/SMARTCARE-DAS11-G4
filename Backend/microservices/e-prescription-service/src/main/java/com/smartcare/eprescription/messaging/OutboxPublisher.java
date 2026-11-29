package com.smartcare.eprescription.messaging;

import com.smartcare.eprescription.domain.OutboxEvent;
import com.smartcare.eprescription.repository.OutboxRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

/**
 * Publie les evenements de l'outbox. Si le broker est injoignable, l'operation metier a deja reussi :
 * les evenements restent non publies et sont retentes au prochain passage.
 */
@Component
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class OutboxPublisher {

    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);

    private final OutboxRepository outbox;
    private final RabbitTemplate rabbit;

    public OutboxPublisher(OutboxRepository outbox, RabbitTemplate rabbit) {
        this.outbox = outbox;
        this.rabbit = rabbit;
    }

    @Scheduled(fixedDelayString = "${smartcare.outbox.poll-ms:5000}")
    @Transactional
    public void publishPending() {
        for (OutboxEvent event : outbox.findTop50ByPublishedAtIsNullOrderByCreatedAtAsc()) {
            try {
                Message message = MessageBuilder
                        .withBody(event.getPayload().getBytes(StandardCharsets.UTF_8))
                        .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                        .build();
                rabbit.send(RabbitConfig.EXCHANGE, event.getEventType(), message);
                event.setPublishedAt(Instant.now());
                log.info("Evenement publie : {} ({})", event.getEventType(), event.getPrescriptionId());
            } catch (AmqpException e) {
                log.warn("RabbitMQ indisponible, publication retentee plus tard : {}", e.getMessage());
                return;
            }
        }
    }
}
