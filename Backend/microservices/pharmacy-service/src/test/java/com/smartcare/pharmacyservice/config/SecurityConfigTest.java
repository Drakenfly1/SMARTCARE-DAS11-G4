package com.smartcare.pharmacyservice.config;

import com.smartcare.pharmacyservice.controller.CategoryController;
import com.smartcare.pharmacyservice.controller.MedicationController;
import com.smartcare.pharmacyservice.controller.StockController;
import com.smartcare.pharmacyservice.controller.InstanceController;
import com.smartcare.pharmacyservice.controller.PrescriptionVerificationController;
import com.smartcare.pharmacyservice.controller.PharmacySettingsController;
import com.smartcare.pharmacyservice.service.PrescriptionVerificationService;
import com.smartcare.pharmacyservice.dto.PrescriptionVerification;
import java.util.UUID;
import java.time.LocalDate;
import com.smartcare.pharmacyservice.model.Medication;
import com.smartcare.pharmacyservice.model.Stock;
import com.smartcare.pharmacyservice.service.CategoryService;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {MedicationController.class, StockController.class, CategoryController.class, InstanceController.class,
        PrescriptionVerificationController.class, PharmacySettingsController.class},
        properties = {"spring.cloud.config.enabled=false", "spring.cloud.bus.enabled=false"})
@Import(SecurityConfig.class)
class SecurityConfigTest {

    private static final String MEDICATIONS = "/api/medications";
    private static final String MEDICATION = """
            {"name":"Demo","reference":"TEST-001","price":1.0}
            """;
    private static final String MOVEMENT = """
            {"quantity":1,"reason":"test","performedBy":"demo"}
            """;
    private static final String STOCK = """
            {"medicationId":"1","quantity":10,"minimumQuantity":2}
            """;

    @Autowired MockMvc mvc;
    @MockitoBean JwtDecoder decoder;
    @MockitoBean MedicationService medications;
    @MockitoBean StockService stocks;
    @MockitoBean StockMovementService movements;
    @MockitoBean CategoryService categories;
    @MockitoBean PrescriptionVerificationService verification;
    @MockitoBean NotificationSettings notificationSettings;

    @BeforeEach
    void setup() {
        when(decoder.decode("responsable")).thenReturn(token("responsable", "pharmacy-service", "responsable_pharmacie", "pharmacy-service"));
        when(decoder.decode("pharmacien")).thenReturn(token("pharmacien", "pharmacy-service", "pharmacien", "pharmacy-service"));
        when(decoder.decode("gateway")).thenReturn(token("gateway", "pharmacy-service", "gateway_read", "gateway"));
        when(decoder.decode("wrong-client")).thenReturn(token("wrong-client", "pharmacy-service", "gateway_read", "pharmacy-service"));
        when(decoder.decode("other-responsable")).thenReturn(token("other-responsable", "patient-service", "responsable_pharmacie", "patient-service"));
        when(decoder.decode("legacy-admin")).thenReturn(token("legacy-admin", "pharmacy-service", "admin", "pharmacy-service"));
        when(decoder.decode("legacy-user")).thenReturn(token("legacy-user", "pharmacy-service", "user", "pharmacy-service"));
        when(decoder.decode("realm-role")).thenReturn(Jwt.withTokenValue("realm-role")
                .header("alg", "RS256").subject("test")
                .claim("realm_access", Map.of("roles", List.of("responsable_pharmacie"))).build());
        when(decoder.decode("malformed")).thenReturn(Jwt.withTokenValue("malformed")
                .header("alg", "RS256").subject("test")
                .claim("resource_access", Map.of("pharmacy-service", Map.of("roles", "responsable_pharmacie"))).build());
        when(decoder.decode("invalid")).thenThrow(new BadJwtException("invalid token"));
        when(medications.findAll()).thenReturn(List.of());
        when(medications.create(any(Medication.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(stocks.findAll()).thenReturn(List.of());
        when(stocks.getLowStocks()).thenReturn(List.of());
        when(stocks.create(any(Stock.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(categories.findAll()).thenReturn(List.of());
        when(movements.entry(eq("1"), any())).thenReturn(new Stock());
        when(movements.exit(eq("1"), any())).thenReturn(new Stock());
    }

    private static Jwt token(String value, String client, String role, String azp) {
        return Jwt.withTokenValue(value).header("alg", "RS256").subject("test")
                .claim("azp", azp)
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
    void pharmacienAndResponsableCanReadAndRecordStockMovements() throws Exception {
        for (String role : List.of("pharmacien", "responsable")) {
            mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer " + role)).andExpect(status().isOk());
            mvc.perform(get("/api/stocks").header("Authorization", "Bearer " + role)).andExpect(status().isOk());
            mvc.perform(post("/api/stocks/1/entry").header("Authorization", "Bearer " + role)
                    .contentType(MediaType.APPLICATION_JSON).content(MOVEMENT)).andExpect(status().isOk());
            mvc.perform(post("/api/stocks/1/exit").header("Authorization", "Bearer " + role)
                    .contentType(MediaType.APPLICATION_JSON).content(MOVEMENT)).andExpect(status().isOk());
        }
    }

    @Test
    void responsableCanManageCatalogAndStockAdministration() throws Exception {
        mvc.perform(post(MEDICATIONS).header("Authorization", "Bearer responsable")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION)).andExpect(status().isCreated());
        mvc.perform(get("/api/categories").header("Authorization", "Bearer responsable")).andExpect(status().isOk());
        mvc.perform(get("/api/stocks/alerts").header("Authorization", "Bearer responsable")).andExpect(status().isOk());
        mvc.perform(post("/api/stocks").header("Authorization", "Bearer responsable")
                .contentType(MediaType.APPLICATION_JSON).content(STOCK)).andExpect(status().isCreated());
    }

    @Test
    void pharmacienCannotManageCatalogOrStockAdministration() throws Exception {
        mvc.perform(post(MEDICATIONS).header("Authorization", "Bearer pharmacien")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION)).andExpect(status().isForbidden());
        mvc.perform(put(MEDICATIONS + "/1").header("Authorization", "Bearer pharmacien")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION)).andExpect(status().isForbidden());
        mvc.perform(delete(MEDICATIONS + "/1").header("Authorization", "Bearer pharmacien"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/categories").header("Authorization", "Bearer pharmacien")).andExpect(status().isForbidden());
        mvc.perform(get("/api/stocks/alerts").header("Authorization", "Bearer pharmacien")).andExpect(status().isForbidden());
        mvc.perform(post("/api/stocks").header("Authorization", "Bearer pharmacien")
                .contentType(MediaType.APPLICATION_JSON).content(STOCK)).andExpect(status().isForbidden());
        verifyNoInteractions(medications, stocks, movements, categories);
    }

    @Test
    void gatewayTechnicalRoleHasOnlyNarrowReadAccess() throws Exception {
        mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer gateway")).andExpect(status().isOk());
        mvc.perform(get(MEDICATIONS + "/instance").header("Authorization", "Bearer gateway")).andExpect(status().isOk());
        mvc.perform(get("/api/stocks").header("Authorization", "Bearer gateway")).andExpect(status().isForbidden());
        mvc.perform(post("/api/stocks/1/entry").header("Authorization", "Bearer gateway")
                .contentType(MediaType.APPLICATION_JSON).content(MOVEMENT)).andExpect(status().isForbidden());
        mvc.perform(post(MEDICATIONS).header("Authorization", "Bearer gateway")
                .contentType(MediaType.APPLICATION_JSON).content(MEDICATION)).andExpect(status().isForbidden());
        verifyNoInteractions(stocks, movements, categories);
    }

    @Test
    void foreignRealmLegacyAndMalformedRolesDoNotGrantAccess() throws Exception {
        for (String token : List.of("wrong-client", "other-responsable", "realm-role", "malformed", "legacy-admin", "legacy-user")) {
            mvc.perform(get(MEDICATIONS).header("Authorization", "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
        verifyNoInteractions(medications);
    }

    @Test
    void verificationAllowsOnlyPharmacyBusinessRoles() throws Exception {
        UUID id = UUID.randomUUID();
        String url = "/api/dispensations/prescriptions/" + id + "/verification";
        when(verification.verify(id)).thenReturn(new PrescriptionVerification(
                id, "RX-TEST", "ISSUED", LocalDate.now().plusDays(1), true));
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        mvc.perform(get(url).header("Authorization", "Bearer gateway")).andExpect(status().isForbidden());
        mvc.perform(get(url).header("Authorization", "Bearer pharmacien")).andExpect(status().isOk());
        mvc.perform(get(url).header("Authorization", "Bearer responsable")).andExpect(status().isOk());
    }

    @Test
    void configPreviewIsManagerOnly() throws Exception {
        when(notificationSettings.getPrefix()).thenReturn("Test");
        mvc.perform(get("/api/stocks/settings").header("Authorization", "Bearer pharmacien"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/stocks/settings").header("Authorization", "Bearer responsable"))
                .andExpect(status().isOk());
    }

    @Test
    void unimplementedDispensationRoutesAreNotAutomaticallyAuthorized() throws Exception {
        mvc.perform(post("/api/dispensations").header("Authorization", "Bearer pharmacien"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/dispensations").header("Authorization", "Bearer responsable"))
                .andExpect(status().isForbidden());
    }
}
