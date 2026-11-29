package com.smartcare.eprescription.client;

import com.smartcare.eprescription.exception.NotFoundException;
import com.smartcare.eprescription.exception.ServiceUnavailableException;
import com.smartcare.eprescription.security.CurrentUser;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Verifie qu'un patient existe (GET /api/patients/{id} sur patient-service).
 * Timeout 2 s ; cache de 5 min des patients deja valides ; patient-service indisponible -> 503.
 * Resilience4j : circuit breaker "patientService" avec methode de fallback (voir application.properties).
 */
@Component
public class PatientClient {

    private static final Logger log = LoggerFactory.getLogger(PatientClient.class);
    private static final Duration CACHE_TTL = Duration.ofMinutes(5);

    private final RestClient client;
    private final CurrentUser currentUser;
    private final boolean enabled;
    private final Map<String, Instant> validatedPatients = new ConcurrentHashMap<>();

    public PatientClient(@LoadBalanced RestClient.Builder loadBalancedBuilder,
                         CurrentUser currentUser,
                         @Value("${smartcare.patient-check.enabled:false}") boolean enabled,
                         @Value("${smartcare.patient-service.url:http://patient-service}") String url,
                         @Value("${smartcare.patient-service.load-balanced:true}") boolean loadBalanced) {
        this.currentUser = currentUser;
        this.enabled = enabled;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(2000);

        RestClient.Builder builder = loadBalanced ? loadBalancedBuilder : RestClient.builder();
        this.client = builder.baseUrl(url).requestFactory(factory).build();
    }

    @CircuitBreaker(name = "patientService", fallbackMethod = "patientFallback")
    public void assertPatientExists(String patientId) {
        if (!enabled) {
            return;
        }
        Instant validatedAt = validatedPatients.get(patientId);
        if (validatedAt != null && validatedAt.plus(CACHE_TTL).isAfter(Instant.now())) {
            return;
        }
        try {
            RestClient.RequestHeadersSpec<?> request = client.get().uri("/api/patients/{id}", patientId);
            String token = currentUser.bearerToken();
            if (token != null) {
                request = request.header("Authorization", "Bearer " + token);
            }
            request.retrieve().toBodilessEntity();
            validatedPatients.put(patientId, Instant.now());
        } catch (HttpClientErrorException.NotFound e) {
            throw new NotFoundException("Patient introuvable : " + patientId);
        } catch (HttpClientErrorException e) {
            log.warn("patient-service a refuse la requete : {}", e.getStatusCode());
            throw new ServiceUnavailableException("Verification du patient impossible (HTTP " + e.getStatusCode().value() + ")");
        } catch (RestClientException e) {
            log.warn("patient-service indisponible : {}", e.getMessage());
            throw new ServiceUnavailableException("patient-service indisponible, ordonnance non creee");
        }
    }

    /**
     * Fallback du circuit breaker : appele quand patient-service echoue ou quand le circuit est OUVERT.
     * Un patient introuvable (404) reste une reponse metier : on la relance telle quelle.
     */
    private void patientFallback(String patientId, Throwable cause) {
        if (cause instanceof NotFoundException notFound) {
            throw notFound;
        }
        if (cause instanceof CallNotPermittedException) {
            log.warn("Circuit breaker OUVERT : appel a patient-service refuse immediatement (fallback)");
            throw new ServiceUnavailableException("Circuit breaker ouvert : patient-service est indisponible, ordonnance non creee (fallback)");
        }
        log.warn("patient-service en echec ({}), fallback active", cause.toString());
        throw new ServiceUnavailableException("patient-service indisponible, ordonnance non creee (fallback)");
    }
}
