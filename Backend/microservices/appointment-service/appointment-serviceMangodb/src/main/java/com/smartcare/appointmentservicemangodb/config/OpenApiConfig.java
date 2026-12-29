package com.smartcare.appointmentservicemangodb.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import java.util.Map;

@Configuration
public class OpenApiConfig {

    private static final Map<String, String> DESCRIPTIONS = Map.of(
            "204", "Deleted",
            "400", "Invalid data",
            "401", "Missing or invalid token",
            "403", "Access denied",
            "404", "Resource not found",
            "409", "Conflict (time slot, email or status)",
            "424", "patient-service unavailable or unreadable");

    // specific codes of each endpoint (401 and 403 are added everywhere)
    private static final Map<String, List<String>> ERRORS = Map.ofEntries(
            Map.entry("GET /api/appointments/my", List.of("404")),
            Map.entry("GET /api/appointments/availability", List.of("400", "404")),
            Map.entry("GET /api/appointments/{id}", List.of("404")),
            Map.entry("POST /api/appointments", List.of("400", "404", "409", "424")),
            Map.entry("PUT /api/appointments/{id}", List.of("400", "404", "409")),
            Map.entry("DELETE /api/appointments/{id}", List.of("204", "404")),
            Map.entry("PATCH /api/appointments/{id}/cancel", List.of("404", "409")),
            Map.entry("PATCH /api/appointments/{id}/confirm", List.of("404", "409")),
            Map.entry("PATCH /api/appointments/{id}/complete", List.of("404", "409")),
            Map.entry("GET /api/doctors/me", List.of("404")),
            Map.entry("PUT /api/doctors/me", List.of("404")),
            Map.entry("GET /api/doctors/{id}", List.of("404")),
            Map.entry("POST /api/doctors", List.of("400", "409")),
            Map.entry("PUT /api/doctors/{id}", List.of("400", "404", "409")),
            Map.entry("DELETE /api/doctors/{id}", List.of("404")));

    @Bean
    public OpenAPI appointmentOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("SmartCare - Appointment Service API")
                        .version("1.0.0")
                        .description("Appointments and doctors management"))
                .servers(List.of(new Server().url("/")))
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
    }

    @Bean
    public OpenApiCustomizer errorCodes() {
        return openApi -> openApi.getPaths().forEach((path, item) ->
                item.readOperationsMap().forEach((method, operation) -> {
                    ApiResponses responses = operation.getResponses();
                    add(responses, "401");
                    add(responses, "403");
                    String key = method + " " + path;
                    ERRORS.getOrDefault(key, List.of()).forEach(code -> add(responses, code));
                    if (key.equals("DELETE /api/appointments/{id}")) {
                        responses.remove("200");
                    }
                }));
    }

    private void add(ApiResponses responses, String code) {
        responses.addApiResponse(code, new ApiResponse().description(DESCRIPTIONS.get(code)));
    }
}