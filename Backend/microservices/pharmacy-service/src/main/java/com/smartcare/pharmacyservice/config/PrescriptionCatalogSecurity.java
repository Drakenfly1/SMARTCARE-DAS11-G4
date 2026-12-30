package com.smartcare.pharmacyservice.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Configuration
public class PrescriptionCatalogSecurity {
    // Dedicated read-only chain. The existing pharmacy rules and all writes remain untouched.
    @Bean
    @Order(1)
    SecurityFilterChain prescriptionCatalogChain(HttpSecurity http) throws Exception {
        var converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Object realm = jwt.getClaim("realm_access");
            if (realm instanceof Map<?, ?> claims && claims.get("roles") instanceof Collection<?> roles
                    && roles.stream().anyMatch(r -> r instanceof String value &&
                       List.of("DOCTOR", "MEDECIN").contains(value.toUpperCase(Locale.ROOT)))) {
                return List.of(new SimpleGrantedAuthority("ROLE_PRESCRIPTION_CATALOG"));
            }
            return List.of();
        });
        return http.securityMatcher("/api/medications/prescription-catalog")
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(cache -> cache.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/medications/prescription-catalog")
                        .hasRole("PRESCRIPTION_CATALOG")
                        .anyRequest().denyAll())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(converter)))
                .build();
    }
}
