package com.smartcare.pharmacyservice.producer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.pharmacyservice.config.RabbitMQConfig;
import com.smartcare.pharmacyservice.messaging.PrescriptionDispensedEvent;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.repository.DispensationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Component
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class DispensationOutboxPublisher {
    private static final Logger log = LoggerFactory.getLogger(DispensationOutboxPublisher.class);
    private final DispensationRepository repository;
    private final MongoTemplate mongo;
    private final RabbitTemplate rabbit;
    private final ObjectMapper mapper;

    public DispensationOutboxPublisher(DispensationRepository repository, MongoTemplate mongo,
                                      RabbitTemplate rabbit, ObjectMapper mapper) {
        this.repository = repository;
        this.mongo = mongo;
        this.rabbit = rabbit;
        this.mapper = mapper;
    }

    @Scheduled(fixedDelayString = "${smartcare.dispensation.outbox.delay-ms:3000}")
    public void publishPending() {
        for (Dispensation d : repository.findTop20ByPublishedAtIsNullOrderByDispensedAtAsc()) {
            try {
                // Stable application event ID; separate unique correlation per publication attempt.
                Message message = MessageBuilder.withBody(mapper.writeValueAsBytes(PrescriptionDispensedEvent.from(d)))
                        .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                        .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                        .setMessageId(d.eventId()).build();
                CorrelationData correlation = new CorrelationData(UUID.randomUUID().toString());
                rabbit.send(RabbitMQConfig.EXCHANGE, RabbitMQConfig.DISPENSED_KEY, message, correlation);
                var confirmation = correlation.getFuture().get(5, TimeUnit.SECONDS);
                if (!confirmation.isAck() || correlation.getReturned() != null) {
                    log.warn("Dispensation event {} not routed/confirmed; kept pending", d.eventId());
                    continue;
                }
                // At-least-once: a crash after broker confirmation but before this update can resend.
                mongo.updateFirst(Query.query(Criteria.where("_id").is(d.id()).and("publishedAt").is(null)),
                        new Update().set("publishedAt", Instant.now()), Dispensation.class);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception e) {
                log.warn("Dispensation event {} remains pending ({})", d.eventId(), e.getClass().getSimpleName());
            }
        }
    }
}
