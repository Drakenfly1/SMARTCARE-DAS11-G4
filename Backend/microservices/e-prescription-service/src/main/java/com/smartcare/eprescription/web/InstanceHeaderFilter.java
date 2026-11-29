package com.smartcare.eprescription.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Ajoute l'en-tete X-Served-By (nom du service + port) a chaque reponse et ecrit une ligne de log.
 * Sert a prouver la repartition des requetes entre deux instances (load balancing via la gateway).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class InstanceHeaderFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(InstanceHeaderFilter.class);

    private final String serviceName;

    public InstanceHeaderFilter(@Value("${spring.application.name}") String serviceName) {
        this.serviceName = serviceName;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String instance = serviceName + ":" + request.getLocalPort();
        response.setHeader("X-Served-By", instance);
        if (request.getRequestURI().startsWith("/api/")) {
            log.info("[{}] {} {}", instance, request.getMethod(), request.getRequestURI());
        }
        chain.doFilter(request, response);
    }
}
