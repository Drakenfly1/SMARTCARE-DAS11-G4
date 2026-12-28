package com.smartcare.pharmacyservice.client;

import com.smartcare.pharmacyservice.config.FeignAuthConfig;
import com.smartcare.pharmacyservice.dto.PrescriptionSummary;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.UUID;

@FeignClient(name = "e-prescription-service", url = "${smartcare.eprescription.url:}",
        configuration = FeignAuthConfig.class)
public interface PrescriptionClient {
    @GetMapping("/api/prescriptions/{id}")
    PrescriptionSummary getPrescription(@PathVariable("id") UUID id);
}
