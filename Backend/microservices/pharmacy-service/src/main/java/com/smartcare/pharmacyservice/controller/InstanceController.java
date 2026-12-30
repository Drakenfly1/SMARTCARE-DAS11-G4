package com.smartcare.pharmacyservice.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@PreAuthorize("hasAnyRole('RESPONSABLE_PHARMACIE', 'PHARMACIEN', 'GATEWAY_READ')")
public class InstanceController {

    @Value("${server.port:8074}")
    private int port;

    @GetMapping("/api/medications/instance")
    public Map<String, Object> getInstance() {
        return Map.of(
                "service", "PHARMACY-SERVICE",
                "instancePort", port
        );
    }
}
