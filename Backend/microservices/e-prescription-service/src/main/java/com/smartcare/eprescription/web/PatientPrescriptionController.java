package com.smartcare.eprescription.web;

import com.smartcare.eprescription.dto.PageResponse;
import com.smartcare.eprescription.dto.PrescriptionResponse;
import com.smartcare.eprescription.service.PrescriptionService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Historique des ordonnances d'un patient : GET /api/patients/{patientId}/prescriptions */
@RestController
public class PatientPrescriptionController {

    private final PrescriptionService service;

    public PatientPrescriptionController(PrescriptionService service) {
        this.service = service;
    }

    @GetMapping("/api/patients/{patientId}/prescriptions")
    public PageResponse<PrescriptionResponse> byPatient(
            @PathVariable String patientId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        return service.search(patientId, null, null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt")));
    }
}
