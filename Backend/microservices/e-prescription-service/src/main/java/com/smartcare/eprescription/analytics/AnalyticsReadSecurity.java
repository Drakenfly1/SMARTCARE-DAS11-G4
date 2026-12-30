package com.smartcare.eprescription.analytics;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.Collection;
import java.util.Map;

/** Dedicated, exact-path read-only security chain. Existing business routes are untouched. */
@Configuration
@Profile("secured")
public class AnalyticsReadSecurity implements WebMvcConfigurer {
    private static final String[] PATHS = {"/api/prescriptions/analytics/summary"};

    // Prevent this dedicated technical account from using ordinary business controllers,
    // including any endpoint that might accept an otherwise merely authenticated JWT.
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response,
                                     Object handler) throws Exception {
                var authentication = SecurityContextHolder.getContext().getAuthentication();
                if (authentication instanceof JwtAuthenticationToken token
                        && "smartcare-analytics".equals(token.getToken().getClaimAsString("azp"))) {
                    String path = request.getRequestURI().substring(request.getContextPath().length());
                    if (!"GET".equals(request.getMethod()) || !Arrays.asList(PATHS).contains(path)) {
                        response.sendError(403);
                        return false;
                    }
                }
                return true;
            }
        });
    }

    @Bean
    @Order(-100)
    SecurityFilterChain analyticsReadFilterChain(HttpSecurity http) throws Exception {
        return http.securityMatcher(PATHS)
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a.requestMatchers(HttpMethod.GET, PATHS)
                .access((authentication, context) -> {
                    var principal = authentication.get();
                    if (!(principal instanceof JwtAuthenticationToken token) || !token.isAuthenticated()) {
                        return new AuthorizationDecision(false);
                    }
                    var jwt = token.getToken();
                    Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
                    boolean technicalRole = realm != null
                        && realm.get("roles") instanceof Collection<?> roles
                        && roles.contains("SMART_ANALYTICS_READ");
                    return new AuthorizationDecision(technicalRole
                        && "smartcare-analytics".equals(jwt.getClaimAsString("azp"))
                        && "Bearer".equals(jwt.getClaimAsString("typ")));
                })
                .anyRequest().denyAll())
            .oauth2ResourceServer(o -> o.jwt(jwt -> {}))
            .build();
    }
}
