package com.smartcare.pharmacyservice.service;

import com.smartcare.pharmacyservice.client.PrescriptionClient;
import com.smartcare.pharmacyservice.dto.PrescriptionSummary;
import com.smartcare.pharmacyservice.dto.PrescriptionVerification;
import feign.FeignException;
import feign.codec.DecodeException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.UUID;

@Service
public class PrescriptionVerificationService {
    private final PrescriptionClient client;

    public PrescriptionVerificationService(PrescriptionClient client) {
        this.client = client;
    }

    public PrescriptionVerification verify(UUID id) {
        PrescriptionSummary prescription = getSummary(id);
        boolean current = "ISSUED".equals(prescription.status())
                && prescription.validUntil() != null
                && !prescription.validUntil().isBefore(LocalDate.now());
        return new PrescriptionVerification(id, prescription.reference(), prescription.status(),
                prescription.validUntil(), current);
    }

    public PrescriptionSummary getSummary(UUID id) {
        try {
            PrescriptionSummary prescription = client.getPrescription(id);
            if (prescription == null || !id.equals(prescription.id()) || prescription.status() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid ePrescription response");
            }
            return prescription;
        } catch (DecodeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid ePrescription response");
        } catch (FeignException e) {
            throw switch (e.status()) {
                case 404 -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prescription not found");
                case 401, 403 -> new ResponseStatusException(HttpStatus.FORBIDDEN, "ePrescription denied access");
                default -> new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "ePrescription unavailable");
            };
        }
    }
}
