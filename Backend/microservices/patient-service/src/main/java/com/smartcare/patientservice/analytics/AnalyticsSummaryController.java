package com.smartcare.patientservice.analytics;
import com.smartcare.patientservice.repository.PatientRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
public class AnalyticsSummaryController {
    private final PatientRepository patients;
    public AnalyticsSummaryController(PatientRepository patients) {this.patients = patients;}
    @GetMapping("/api/patients/analytics/summary")
    public Map<String, Long> summary() {return Map.of("totalPatients", patients.count());}
}
