package com.smartcare.gateway;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class FallbackController {

    private ResponseEntity<Map<String, Object>> unavailable(
            String service, String message) {

        return ResponseEntity
                .status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of(
                        "service", service,
                        "status", "FALLBACK",
                        "degraded", true,
                        "message", message
                ));
    }

    @RequestMapping("/fallback/patients")
    public ResponseEntity<Map<String, Object>> patientsFallback() {
        return unavailable(
                "PATIENT-SERVICE",
                "Patient Service temporairement indisponible"
        );
    }

    @RequestMapping("/fallback/appointments")
    public ResponseEntity<Map<String, Object>> appointmentsFallback() {
        return unavailable(
                "APPOINTMENT-SERVICE",
                "Appointment Service temporairement indisponible"
        );
    }

    @RequestMapping("/fallback/prescriptions")
    public ResponseEntity<Map<String, Object>> prescriptionsFallback() {
        return unavailable(
                "E-PRESCRIPTION-SERVICE",
                "Prescription indisponible. Operation non confirmee"
        );
    }

    @RequestMapping("/fallback/pharmacy")
    public ResponseEntity<Map<String, Object>> pharmacyFallback() {
        return unavailable(
                "PHARMACY-SERVICE",
                "Pharmacy Service indisponible. Operation non confirmee"
        );
    }

    @RequestMapping("/fallback/smart")
    public ResponseEntity<Map<String, Object>> smartFallback() {
        return unavailable(
                "SMART-SERVICE",
                "Les statistiques intelligentes sont temporairement indisponibles"
        );
    }
}