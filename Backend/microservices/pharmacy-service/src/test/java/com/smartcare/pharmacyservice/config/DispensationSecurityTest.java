package com.smartcare.pharmacyservice.config;

import com.smartcare.pharmacyservice.controller.DispensationController;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.service.DispensationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DispensationController.class,
        properties = {"spring.cloud.config.enabled=false", "spring.cloud.bus.enabled=false"})
@Import(SecurityConfig.class)
class DispensationSecurityTest {
    @Autowired MockMvc mvc;
    @MockitoBean JwtDecoder decoder;
    @MockitoBean DispensationService dispensations;

    @BeforeEach
    void setup() {
        when(decoder.decode("pharmacien")).thenReturn(token("pharmacien", "pharmacy-service", "pharmacien", "frontend"));
        when(decoder.decode("responsable")).thenReturn(token("responsable", "pharmacy-service", "responsable_pharmacie", "frontend"));
        when(decoder.decode("gateway")).thenReturn(token("gateway", "pharmacy-service", "gateway_read", "gateway"));
        when(decoder.decode("other-client")).thenReturn(token("other-client", "patient-service", "responsable_pharmacie", "frontend"));
    }

    private static Jwt token(String value, String client, String role, String azp) {
        return Jwt.withTokenValue(value).header("alg", "RS256").subject("test")
                .claim("azp", azp)
                .claim("resource_access", Map.of(client, Map.of("roles", List.of(role)))).build();
    }

    @Test
    void dispenseRestrictedToPharmacyBusinessRoles() throws Exception {
        UUID id = UUID.randomUUID();
        String path = "/api/dispensations/prescriptions/" + id + "/dispense";
        var d = new Dispensation(id.toString(), "RX", "test", Instant.now(),
                List.of(new Dispensation.Item("m1", 1)), UUID.randomUUID().toString(), null);
        when(dispensations.dispense(eq(id), eq("test"))).thenReturn(new DispensationService.Result(d, true));
        mvc.perform(post(path).header("Authorization", "Bearer pharmacien")).andExpect(status().isCreated());
        mvc.perform(post(path).header("Authorization", "Bearer responsable")).andExpect(status().isCreated());
        mvc.perform(post(path).header("Authorization", "Bearer gateway")).andExpect(status().isForbidden());
        mvc.perform(post(path).header("Authorization", "Bearer other-client")).andExpect(status().isForbidden());
        mvc.perform(post(path)).andExpect(status().isUnauthorized());
    }
}
