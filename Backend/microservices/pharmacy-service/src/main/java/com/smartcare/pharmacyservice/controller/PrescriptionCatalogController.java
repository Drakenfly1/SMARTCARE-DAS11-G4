package com.smartcare.pharmacyservice.controller;

import com.smartcare.pharmacyservice.model.Medication;
import com.smartcare.pharmacyservice.model.Stock;
import com.smartcare.pharmacyservice.service.MedicationService;
import com.smartcare.pharmacyservice.service.StockService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;

@RestController
@RequestMapping("/api/medications/prescription-catalog")
public class PrescriptionCatalogController {
    private final MedicationService medications;
    private final StockService stocks;

    public PrescriptionCatalogController(MedicationService medications, StockService stocks) {
        this.medications = medications;
        this.stocks = stocks;
    }

    // Only data needed by a prescriber, no prices, stock IDs or stock movement permissions.
    public record Option(String id, String name, String reference, String dosage,
                         String unit, Integer availableQuantity, LocalDate expirationDate) {}

    @GetMapping
    @PreAuthorize("hasRole('PRESCRIPTION_CATALOG')")
    public List<Option> catalog() {
        var quantities = new HashMap<String, Integer>();
        for (Stock stock : stocks.findAll()) {
            quantities.put(stock.getMedicationId(), stock.getQuantity());
        }
        return medications.findAll().stream()
                .sorted(Comparator.comparing(Medication::getName, String.CASE_INSENSITIVE_ORDER))
                .map(m -> new Option(m.getId(), m.getName(), m.getReference(), m.getDosage(),
                        m.getUnit(), quantities.get(m.getId()), m.getExpirationDate()))
                .toList();
    }
}
