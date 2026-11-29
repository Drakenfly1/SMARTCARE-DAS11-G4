package com.smartcare.eprescription.messaging;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.eprescription.service.PrescriptionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.UUID;

/** Consomme pharmacy.prescription.dispensed : l'ordonnance passe a DISPENSED. */
@Component
@ConditionalOnProperty(name = "smartcare.messaging.enabled", havingValue = "true")
public class PharmacyEventListener {

    private static final Logger log = LoggerFactory.getLogger(PharmacyEventListener.class);

    private final PrescriptionService service;
    private final ObjectMapper objectMapper;

    public PharmacyEventListener(PrescriptionService service, ObjectMapper objectMapper) {
        this.service = service;
        this.objectMapper = objectMapper;
    }

    @RabbitListener(queues = RabbitConfig.DISPENSED_QUEUE)
    public void onDispensed(Message message) {
        try {
            JsonNode json = objectMapper.readTree(message.getBody());
            String prescriptionId = json.path("prescriptionId").asText(null);
            if (prescriptionId == null) {
                log.warn("Evenement de delivrance sans prescriptionId : ignore");
                return;
            }
            service.markDispensed(UUID.fromString(prescriptionId), "pharmacy-service");
        } catch (IOException | IllegalArgumentException e) {
            log.warn("Evenement de delivrance illisible, ignore : {}", e.getMessage());
        }
    }
}
