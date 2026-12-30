package com.smartcare.gateway;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"spring.profiles.active=static", "spring.cloud.discovery.enabled=false", "eureka.client.enabled=false"})
class GatewaySecurityTest {

    private static HttpServer pharmacy;

    @DynamicPropertySource
    static void upstream(DynamicPropertyRegistry registry) throws IOException {
        pharmacy = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        pharmacy.createContext("/api/medications", exchange -> {
            String authorization = exchange.getRequestHeaders().getFirst("Authorization");
            int status = "Bearer valid".equals(authorization) ? 200 : 403;
            byte[] body = (status == 200 ? "[]" : "").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
            try (var response = exchange.getResponseBody()) {
                response.write(body);
            }
        });
        pharmacy.createContext("/openapi/pharmacy", exchange -> {
            byte[] body = "{\"openapi\":\"3.0.3\",\"paths\":{}}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (var response = exchange.getResponseBody()) { response.write(body); }
        });
        pharmacy.start();
        registry.add("PHARMACY_SERVICE_URL", () -> "http://127.0.0.1:" + pharmacy.getAddress().getPort());
    }

    @AfterAll
    static void stopUpstream() {
        if (pharmacy != null) {
            pharmacy.stop(0);
        }
    }

    @Autowired TestRestTemplate client;
    @MockitoBean JwtDecoder decoder;

    @BeforeEach
    void setup() {
        when(decoder.decode("valid")).thenReturn(jwt("valid"));
        when(decoder.decode("denied")).thenReturn(jwt("denied"));
        when(decoder.decode("invalid")).thenThrow(new BadJwtException("invalid token"));
    }

    private static Jwt jwt(String value) {
        return Jwt.withTokenValue(value).header("alg", "RS256").subject("test").build();
    }

    private ResponseEntity<String> get(String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return client.exchange("/api/medications", HttpMethod.GET, new HttpEntity<>(headers), String.class);
    }

    @Test
    void gatewayRejectsMissingAndInvalidTokens() {
        assertThat(get(null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(get("invalid").getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void gatewayForwardsAuthorizationAndPreservesDownstreamStatus() {
        ResponseEntity<String> response = get("valid");
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isEqualTo("[]");
        assertThat(get("denied").getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void gatewayProxiesOpenApiWithoutToken() {
        ResponseEntity<String> response = client.getForEntity("/openapi/pharmacy", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).contains("openapi");
    }

    @Test
    void healthRemainsPublic() {
        assertThat(client.getForEntity("/actuator/health", String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }
}
