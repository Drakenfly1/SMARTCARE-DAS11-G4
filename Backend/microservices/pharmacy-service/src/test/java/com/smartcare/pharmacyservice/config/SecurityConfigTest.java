package com.smartcare.pharmacyservice.config;

import com.smartcare.pharmacyservice.controller.MedicationController;
import com.smartcare.pharmacyservice.controller.StockController;
import com.smartcare.pharmacyservice.model.Medication;
import com.smartcare.pharmacyservice.service.MedicationService;
import com.smartcare.pharmacyservice.service.StockMovementService;
import com.smartcare.pharmacyservice.service.StockService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {MedicationController.class, StockController.class})
@Import(SecurityConfig.class)
class SecurityConfigTest {

    private static final String MEDICATIONS = "/api/medications";
    private static final String MEDICATION = """
            {"name":"Demo","reference":"TEST-001","price":1.0}
            """;

    @Autowired MockMvc mvc;
    @MockitoBean JwtDecoder decoder;
    @MockitoBean MedicationService medications;
    @MockitoBean StockService stocks;
    @MockitoBean StockMovementService movements;

    @BeforeEach
    void setup() {
        when(decoder.decode("admin")).thenReturn(token("admin", "pharmacy-service", "admin"));
        when(decoder.decode("user")).thenReturn(token("user", "pharmacy-service", "user"));
        when(decoder.decode("other-admin")).thenReturn(token("other-admin", "patient-service", "admin"));
        when(decoder.decode("realm-admin")).thenReturn(Jwt.withTokenValue("realm-admin")
                .header("alg", "RS256").subject("test")
                .claim("realm_access", Map.of("roles", List.of("admin"))).build());
        when(decoder.decode("malformed")).thenReturn(Jwt.withTokenValue("malformed")
                .header("alg", "RS256").subject("test")
                .claim("resource_access", Map.of("pharmacy-service", Map.of("roles", "admin"))).build());
        when(decoder.decode("invalid")).thenThrow(new BadJwtException("invalid token"));
        when(medications.findAll()).thenReturn(List.of());
        when(medications.create(any(Medication.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private static Jwt token(String value, String client, String role) {
        return Jwt.withTokenValue(value).header("alg", "RS256").subject("test")
                .claim("resource_access", Map.of(client, Map.of("roles", List.of(role)))).build();
    }

    @Test
    void unauthenticatedAndInvalidTokensAreRejected() throws Exception {
        mvc.perform(get(MEDICATIONS)).andExpect(status().isUnauthorized());
        mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer invalid"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(medications);
    }

    @Test
    void userAndAdminCanRead() throws Exception {
        mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer user")).andExpect(status().isOk());
        mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer admin")).andExpect(status().isOk());
    }

    @Test
    void adminCanCreate() throws Exception {
        mvc.perform(post(MEDICATIONS).header("Authorization", "Bearer admin")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION))
                .andExpect(status().isCreated());
    }

    @Test
    void userCannotModifyData() throws Exception {
        mvc.perform(post(MEDICATIONS).header("Authorization", "Bearer user")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION))
                .andExpect(status().isForbidden());
        mvc.perform(put(MEDICATIONS + "/1").header("Authorization", "Bearer user")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION))
                .andExpect(status().isForbidden());
        mvc.perform(delete(MEDICATIONS + "/1").header("Authorization", "Bearer user"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/stocks/1/entry").header("Authorization", "Bearer user")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":1,\"reason\":\"test\",\"performedBy\":\"test\"}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(medications, stocks, movements);
    }

    @Test
    void foreignRealmAndMalformedRolesDoNotGrantAccess() throws Exception {
        for (String token : List.of("other-admin", "realm-admin", "malformed")) {
            mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
        verifyNoInteractions(medications);
    }
}
