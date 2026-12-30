package com.smartcare.pharmacyservice.producer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.repository.DispensationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DispensationOutboxPublisherTest {
    private final DispensationRepository repository = mock(DispensationRepository.class);
    private final MongoTemplate mongo = mock(MongoTemplate.class);
    private final RabbitTemplate rabbit = mock(RabbitTemplate.class);
    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();
    private final DispensationOutboxPublisher publisher = new DispensationOutboxPublisher(repository, mongo, rabbit, mapper);
    private final Dispensation d = new Dispensation(UUID.randomUUID().toString(), "RX", "hallo",
            Instant.now(), List.of(new Dispensation.Item("m1", 6)), UUID.randomUUID().toString(), null);

    @Test
    void publishesFlatEventAndMarksOnlyConfirmedMessage() throws Exception {
        when(repository.findTop20ByPublishedAtIsNullOrderByDispensedAtAsc()).thenReturn(List.of(d));
        doAnswer(call -> {
            Message msg = call.getArgument(2);
            CorrelationData data = call.getArgument(3);
            var json = mapper.readTree(msg.getBody());
            assertEquals(d.id(), json.path("prescriptionId").asText());
            assertEquals(d.eventId(), json.path("eventId").asText());
            assertEquals(d.eventId(), msg.getMessageProperties().getMessageId());
            assertFalse(json.has("performedBy"));
            data.getFuture().complete(new CorrelationData.Confirm(true, null));
            return null;
        }).when(rabbit).send(eq("smartcare.events"), eq("pharmacy.prescription.dispensed"),
                any(Message.class), any(CorrelationData.class));
        publisher.publishPending();
        verify(mongo).updateFirst(any(Query.class), any(Update.class), eq(Dispensation.class));
    }

    @Test
    void unroutableMessageStaysPendingEvenWithAck() {
        when(repository.findTop20ByPublishedAtIsNullOrderByDispensedAtAsc()).thenReturn(List.of(d));
        doAnswer(call -> {
            Message msg = call.getArgument(2);
            CorrelationData data = call.getArgument(3);
            data.setReturned(new ReturnedMessage(msg, 312, "NO_ROUTE", "smartcare.events",
                    "pharmacy.prescription.dispensed"));
            data.getFuture().complete(new CorrelationData.Confirm(true, null));
            return null;
        }).when(rabbit).send(anyString(), anyString(), any(Message.class), any(CorrelationData.class));
        publisher.publishPending();
        verifyNoInteractions(mongo);
    }
}
