package com.smartcare.pharmacyservice.producer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.pharmacyservice.config.NotificationSettings;
import com.smartcare.pharmacyservice.config.RabbitMQConfig;
import com.smartcare.pharmacyservice.messaging.StockEvent;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import java.time.Instant;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.eq;

class PharmacyEventPublisherTest {
    @Test
    void publishesJsonStockAlertWithExpectedRoutingKey() throws Exception {
        RabbitTemplate rabbit = mock(RabbitTemplate.class);
        NotificationSettings settings = mock(NotificationSettings.class);
        when(settings.getPrefix()).thenReturn("Configuration test");
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
        PharmacyEventPublisher producer = new PharmacyEventPublisher(rabbit, mapper, settings);

        producer.publish(new StockEvent("event-1", "EXIT", "stock-1", "med-1",
                1, 2, true, Instant.now()));

        ArgumentCaptor<Message> captor = ArgumentCaptor.forClass(Message.class);
        verify(rabbit).send(eq(RabbitMQConfig.EXCHANGE), eq("pharmacy.stock.low"), captor.capture());
        JsonNode body = mapper.readTree(captor.getValue().getBody());
        assertEquals("Configuration test", body.path("prefix").asText());
        assertEquals("stock-1", body.path("event").path("stockId").asText());
        assertTrue(body.path("event").path("lowStock").asBoolean());
        assertEquals("event-1", captor.getValue().getMessageProperties().getMessageId());
    }
}
