package com.smartcare.pharmacyservice.service;

import com.smartcare.pharmacyservice.dto.PrescriptionItemSummary;
import com.smartcare.pharmacyservice.dto.PrescriptionSummary;
import com.smartcare.pharmacyservice.dto.StockMovementRequest;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.model.Medication;
import com.smartcare.pharmacyservice.model.Stock;
import com.smartcare.pharmacyservice.repository.DispensationRepository;
import com.smartcare.pharmacyservice.repository.MedicationRepository;
import com.smartcare.pharmacyservice.repository.StockRepository;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.UUID;

@Service
public class DispensationService {
    private final DispensationRepository dispensations;
    private final PrescriptionVerificationService verification;
    private final MedicationRepository medications;
    private final StockRepository stocks;
    private final StockMovementService movements;
    private final TransactionTemplate transaction;

    public DispensationService(DispensationRepository dispensations,
                               PrescriptionVerificationService verification,
                               MedicationRepository medications, StockRepository stocks,
                               StockMovementService movements, PlatformTransactionManager manager) {
        this.dispensations = dispensations;
        this.verification = verification;
        this.medications = medications;
        this.stocks = stocks;
        this.movements = movements;
        this.transaction = new TransactionTemplate(manager);
    }

    public record Result(Dispensation dispensation, boolean created) {}

    public Result dispense(UUID prescriptionId, String operator) {
        String id = prescriptionId.toString();
        // Retry of the exact same prescription is read-only, even after remote status changes.
        var existing = dispensations.findById(id);
        if (existing.isPresent()) {
            return new Result(existing.get(), false);
        }

        // Do not hold a MongoDB transaction open during the network call.
        PrescriptionSummary prescription = verification.getSummary(prescriptionId);
        if (!"ISSUED".equals(prescription.status()) || prescription.validUntil() == null
                || prescription.validUntil().isBefore(LocalDate.now())) {
            // A concurrent request may have already completed and published the event.
            return dispensations.findById(id).map(d -> new Result(d, false))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                            "Prescription not issued or expired"));
        }
        if (prescription.reference() == null || prescription.reference().isBlank()) {
            throw invalidItems();
        }
        List<Dispensation.Item> items = aggregate(prescription.items());

        try {
            return Objects.requireNonNull(transaction.execute(status -> {
                var saved = dispensations.findById(id);
                if (saved.isPresent()) {
                    return new Result(saved.get(), false);
                }
                if (prescription.validUntil().isBefore(LocalDate.now())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Prescription expired");
                }
                Dispensation d = new Dispensation(id, prescription.reference(), operator, Instant.now(),
                        items, UUID.randomUUID().toString(), null);
                // insert (not save/upsert): unique _id ensures one winner under concurrent requests.
                // The outbox document and every stock movement commit or roll back together.
                dispensations.insert(d);
                for (Dispensation.Item item : items) {
                    Medication medication = medications.findById(item.medicationId())
                            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                                    "Medication not available: " + item.medicationId()));
                    if (medication.getExpirationDate() != null
                            && medication.getExpirationDate().isBefore(LocalDate.now())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Medication expired: " + item.medicationId());
                    }
                    Stock stock = stocks.findByMedicationId(item.medicationId())
                            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                                    "Stock not available: " + item.medicationId()));
                    // Existing atomic conditional decrement and movement record join this transaction.
                    movements.exit(stock.getId(), new StockMovementRequest(item.quantity(),
                            "Dispensation " + prescription.reference(), operator));
                }
                return new Result(d, true);
            }));
        } catch (DataAccessException | TransactionException e) {
            // Duplicate key/write conflict or uncertain commit: never blindly repeat a decrement.
            // A visible document is proof the local transaction committed; otherwise retry the same ID.
            try {
                var committed = dispensations.findById(id);
                if (committed.isPresent()) {
                    return new Result(committed.get(), false);
                }
            } catch (DataAccessException ignored) {
                // Database still unreachable: outcome is unknown.
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Dispensation not confirmed; retry the same prescription ID", e);
        }
    }

    static List<Dispensation.Item> aggregate(List<PrescriptionItemSummary> items) {
        if (items == null || items.isEmpty()) {
            throw invalidItems();
        }
        Map<String, Integer> quantities = new TreeMap<>();
        for (PrescriptionItemSummary item : items) {
            if (item == null || item.medicationId() == null || item.medicationId().isBlank()
                    || item.quantity() == null || item.quantity() <= 0) {
                throw invalidItems();
            }
            try {
                quantities.merge(item.medicationId(), item.quantity(), Math::addExact);
            } catch (ArithmeticException e) {
                throw invalidItems();
            }
        }
        return quantities.entrySet().stream()
                .map(entry -> new Dispensation.Item(entry.getKey(), entry.getValue())).toList();
    }

    private static ResponseStatusException invalidItems() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid prescription items");
    }

    public Page<Dispensation> findAll(Pageable pageable) {
        return dispensations.findAll(pageable);
    }

    public Dispensation findById(UUID id) {
        return dispensations.findById(id.toString())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Dispensation not found"));
    }
}
