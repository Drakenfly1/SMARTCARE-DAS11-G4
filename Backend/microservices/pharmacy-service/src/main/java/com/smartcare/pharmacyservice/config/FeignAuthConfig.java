package com.smartcare.pharmacyservice.config;

import feign.RequestInterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Scoped to PrescriptionClient only; forward the authenticated caller's access token. */
public class FeignAuthConfig {
    @Bean
    RequestInterceptor bearerRelay() {
        return template -> {
            if (SecurityContextHolder.getContext().getAuthentication()
                    instanceof JwtAuthenticationToken authentication) {
                template.header(HttpHeaders.AUTHORIZATION,
                        "Bearer " + authentication.getToken().getTokenValue());
            }
        };
    }
}
