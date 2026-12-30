package com.smartcare.pharmacyservice.config;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private static final String CLIENT_ID = "pharmacy-service";

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http,
                                    JwtAuthenticationConverter converter) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(cache -> cache.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/openapi/pharmacy", "/openapi/pharmacy/**",
                                "/swagger-ui.html", "/swagger-ui/**").permitAll()
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/info").permitAll()
                        // Le rôle métier Responsable hérite de toutes les opérations du Pharmacien.
                        // Le compte technique Gateway ne possède qu'un accès de lecture très ciblé.
                        .requestMatchers(HttpMethod.GET, "/api/medications", "/api/medications/instance")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE", "GATEWAY_READ")
                        .requestMatchers(HttpMethod.HEAD, "/api/medications", "/api/medications/instance")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE", "GATEWAY_READ")
                        .requestMatchers(HttpMethod.GET, "/api/dispensations/prescriptions/*/verification",
                                "/api/dispensations", "/api/dispensations/*")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.POST, "/api/dispensations/prescriptions/*/dispense")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.GET, "/api/categories", "/api/categories/**", "/api/stocks/alerts", "/api/stocks/settings")
                        .hasRole("RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.HEAD, "/api/categories", "/api/categories/**", "/api/stocks/alerts", "/api/stocks/settings")
                        .hasRole("RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.GET, "/api/medications/**", "/api/stocks", "/api/stocks/**",
                                "/api/stock-movements", "/api/stock-movements/**")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.HEAD, "/api/medications/**", "/api/stocks", "/api/stocks/**",
                                "/api/stock-movements", "/api/stock-movements/**")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.POST, "/api/stocks/*/entry", "/api/stocks/*/exit")
                        .hasAnyRole("PHARMACIEN", "RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.POST, "/api/medications", "/api/categories", "/api/stocks")
                        .hasRole("RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.PUT, "/api/medications/*", "/api/categories/*")
                        .hasRole("RESPONSABLE_PHARMACIE")
                        .requestMatchers(HttpMethod.DELETE, "/api/medications/*", "/api/categories/*")
                        .hasRole("RESPONSABLE_PHARMACIE")
                        .requestMatchers("/actuator/**").hasRole("RESPONSABLE_PHARMACIE")
                        .anyRequest().denyAll())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(converter)))
                .build();
    }

    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            // Seuls les rôles du client Pharmacy comptent, pas ceux du realm
            // ou d'un autre microservice.
            Object resourceAccess = jwt.getClaims().get("resource_access");
            if (!(resourceAccess instanceof Map<?, ?> resources)
                    || !(resources.get(CLIENT_ID) instanceof Map<?, ?> client)
                    || !(client.get("roles") instanceof Collection<?> roles)) {
                return List.of();
            }

            List<GrantedAuthority> authorities = new ArrayList<>();
            if (roles.contains("responsable_pharmacie")) {
                authorities.add(new SimpleGrantedAuthority("ROLE_RESPONSABLE_PHARMACIE"));
            }
            if (roles.contains("pharmacien")) {
                authorities.add(new SimpleGrantedAuthority("ROLE_PHARMACIEN"));
            }
            // Client Credentials du TP Gateway : uniquement la lecture de démonstration.
            if (roles.contains("gateway_read") && "gateway".equals(jwt.getClaims().get("azp"))) {
                authorities.add(new SimpleGrantedAuthority("ROLE_GATEWAY_READ"));
            }
            return authorities;
        });
        return converter;
    }
}
