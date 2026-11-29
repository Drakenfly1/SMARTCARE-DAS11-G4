package com.smartcare.eprescription.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Identite de l'appelant.
 * - profil "secured" : "sub" du JWT Keycloak ;
 * - sinon : en-tete X-Doctor-Id (valeur par defaut doctor-dev), pratique pour tester sans Keycloak.
 */
@Component
public class CurrentUser {

    public static final String DEV_DOCTOR_HEADER = "X-Doctor-Id";
    public static final String DEFAULT_DEV_DOCTOR = "doctor-dev";

    public String id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwt) {
            return jwt.getToken().getSubject();
        }
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (attributes instanceof ServletRequestAttributes servletAttributes) {
            HttpServletRequest request = servletAttributes.getRequest();
            String header = request.getHeader(DEV_DOCTOR_HEADER);
            if (header != null && !header.isBlank()) {
                return header.trim();
            }
        }
        return DEFAULT_DEV_DOCTOR;
    }

    /** Jeton a propager aux appels inter-services, ou null hors profil secured. */
    public String bearerToken() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwt) {
            return jwt.getToken().getTokenValue();
        }
        return null;
    }
}
