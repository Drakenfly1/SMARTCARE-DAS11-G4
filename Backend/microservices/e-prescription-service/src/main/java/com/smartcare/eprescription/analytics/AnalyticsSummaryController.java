package com.smartcare.eprescription.analytics;
import com.smartcare.eprescription.repository.PrescriptionRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
@Profile("secured")
public class AnalyticsSummaryController {
    private final PrescriptionRepository prescriptions;
    public AnalyticsSummaryController(PrescriptionRepository prescriptions) {this.prescriptions = prescriptions;}
    @GetMapping("/api/prescriptions/analytics/summary")
    public Map<String, Long> summary() {return Map.of("totalPrescriptions", prescriptions.count());}
}
