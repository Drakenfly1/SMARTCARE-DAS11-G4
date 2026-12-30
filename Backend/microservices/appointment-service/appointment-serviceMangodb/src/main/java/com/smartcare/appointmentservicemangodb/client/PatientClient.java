package com.smartcare.appointmentservicemangodb.client;

import feign.RequestInterceptor;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.context.annotation.Bean;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "patient-service", configuration = PatientClient.TokenRelay.class)
public interface PatientClient {

    @GetMapping("/api/patients/{id}")
    PatientDto getPatientById(@PathVariable("id") Long id);

    @GetMapping("/api/patients/me")
    PatientProfileDto getMyPatient();

    record PatientProfileDto(Long id, String firstName, String lastName,
                             String birthDate, String gender, String nationalId) {
        public boolean complete() {
            return firstName != null && !firstName.isBlank()
                    && lastName != null && !lastName.isBlank()
                    && birthDate != null && !birthDate.isBlank()
                    && ("MALE".equals(gender) || "FEMALE".equals(gender))
                    && nationalId != null && !nationalId.isBlank();
        }
    }

    // Scoped to this Feign client, not to every outgoing HTTP request.
    class TokenRelay {
        @Bean
        RequestInterceptor patientTokenRelay() {
            return request -> {
                var authentication = SecurityContextHolder.getContext().getAuthentication();
                if (authentication instanceof JwtAuthenticationToken jwt) {
                    request.removeHeader("Authorization");
                    request.header("Authorization", "Bearer " + jwt.getToken().getTokenValue());
                }
            };
        }
    }
}
