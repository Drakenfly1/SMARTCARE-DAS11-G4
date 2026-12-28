package com.smartcare.pharmacyservice.controller;

import com.smartcare.pharmacyservice.dto.PrescriptionVerification;
import com.smartcare.pharmacyservice.service.PrescriptionVerificationService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/dispensations/prescriptions")
@PreAuthorize("hasAnyRole('RESPONSABLE_PHARMACIE', 'PHARMACIEN')")
public class PrescriptionVerificationController {
    private final PrescriptionVerificationService service;

    public PrescriptionVerificationController(PrescriptionVerificationService service) {
        this.service = service;
    }

    @GetMapping("/{id}/verification")
    public PrescriptionVerification verify(@PathVariable UUID id) {
        return service.verify(id);
    }
}
