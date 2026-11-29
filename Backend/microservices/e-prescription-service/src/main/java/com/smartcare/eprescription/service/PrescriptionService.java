package com.smartcare.eprescription.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.eprescription.client.PatientClient;
import com.smartcare.eprescription.domain.OutboxEvent;
import com.smartcare.eprescription.domain.Prescription;
import com.smartcare.eprescription.domain.PrescriptionItem;
import com.smartcare.eprescription.domain.PrescriptionStatus;
import com.smartcare.eprescription.domain.PrescriptionStatusHistory;
import com.smartcare.eprescription.domain.ReferenceCounter;
import com.smartcare.eprescription.dto.CreatePrescriptionRequest;
import com.smartcare.eprescription.dto.ItemRequest;
import com.smartcare.eprescription.dto.ItemResponse;
import com.smartcare.eprescription.dto.PageResponse;
import com.smartcare.eprescription.dto.PrescriptionResponse;
import com.smartcare.eprescription.dto.StatusHistoryResponse;
import com.smartcare.eprescription.dto.UpdatePrescriptionRequest;
import com.smartcare.eprescription.exception.BadRequestException;
import com.smartcare.eprescription.exception.ConflictException;
import com.smartcare.eprescription.exception.ForbiddenException;
import com.smartcare.eprescription.exception.NotFoundException;
import com.smartcare.eprescription.repository.OutboxRepository;
import com.smartcare.eprescription.repository.PrescriptionRepository;
import com.smartcare.eprescription.repository.ReferenceCounterRepository;
import com.smartcare.eprescription.repository.StatusHistoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PrescriptionService {

    private static final Logger log = LoggerFactory.getLogger(PrescriptionService.class);
    private static final int DEFAULT_VALIDITY_DAYS = 30;

    public static final String EVENT_ISSUED = "prescription.issued";
    public static final String EVENT_CANCELLED = "prescription.cancelled";

    private final PrescriptionRepository prescriptions;
    private final StatusHistoryRepository history;
    private final OutboxRepository outbox;
    private final ReferenceCounterRepository counters;
    private final PatientClient patientClient;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate tx;

    public PrescriptionService(PrescriptionRepository prescriptions,
                               StatusHistoryRepository history,
                               OutboxRepository outbox,
                               ReferenceCounterRepository counters,
                               PatientClient patientClient,
                               ObjectMapper objectMapper,
                               PlatformTransactionManager transactionManager) {
        this.prescriptions = prescriptions;
        this.history = history;
        this.outbox = outbox;
        this.counters = counters;
        this.patientClient = patientClient;
        this.objectMapper = objectMapper;
        this.tx = new TransactionTemplate(transactionManager);
    }

    // ------------------------------------------------------------------ creation

    /**
     * Cree une ordonnance en DRAFT. Le patient est verifie AVANT d'ouvrir la transaction
     * pour ne pas garder une connexion a la base pendant l'appel HTTP.
     */
    public PrescriptionResponse create(CreatePrescriptionRequest request, String doctorId) {
        if (request.validUntil() != null && !request.validUntil().isAfter(LocalDate.now())) {
            throw new BadRequestException("validUntil doit etre dans le futur");
        }
        patientClient.assertPatientExists(request.patientId());

        return tx.execute(status -> {
            Prescription p = new Prescription();
            p.setReference(nextReference());
            p.setPatientId(request.patientId());
            p.setDoctorId(doctorId);
            p.setAppointmentId(request.appointmentId());
            p.setValidUntil(request.validUntil());
            p.setNotes(request.notes());
            p.setStatus(PrescriptionStatus.DRAFT);
            request.items().forEach(item -> p.addItem(toItem(item)));
            Prescription saved = prescriptions.save(p);
            history.save(new PrescriptionStatusHistory(saved.getId(), null, PrescriptionStatus.DRAFT, doctorId));
            return toResponse(saved);
        });
    }

    private String nextReference() {
        int year = Year.now().getValue();
        ReferenceCounter counter = counters.findForUpdate(year)
                .orElseGet(() -> new ReferenceCounter(year, 0));
        counter.setCounterValue(counter.getCounterValue() + 1);
        counters.save(counter);
        return String.format("ORD-%d-%06d", year, counter.getCounterValue());
    }

    // ------------------------------------------------------------------ lecture

    @Transactional(readOnly = true)
    public PrescriptionResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Transactional(readOnly = true)
    public PageResponse<PrescriptionResponse> search(String patientId, PrescriptionStatus status,
                                                     String doctorId, Pageable pageable) {
        Specification<Prescription> spec = (root, query, cb) -> cb.conjunction();
        if (patientId != null && !patientId.isBlank()) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("patientId"), patientId));
        }
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (doctorId != null && !doctorId.isBlank()) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("doctorId"), doctorId));
        }
        Page<Prescription> page = prescriptions.findAll(spec, pageable);
        List<PrescriptionResponse> content = page.getContent().stream().map(this::toResponse).toList();
        return new PageResponse<>(content, page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<StatusHistoryResponse> history(UUID id) {
        find(id);
        return history.findByPrescriptionIdOrderByChangedAtAsc(id).stream()
                .map(h -> new StatusHistoryResponse(h.getOldStatus(), h.getNewStatus(), h.getChangedBy(), h.getChangedAt()))
                .toList();
    }

    // ------------------------------------------------------------------ modification (DRAFT uniquement)

    @Transactional
    public PrescriptionResponse update(UUID id, UpdatePrescriptionRequest request, String actor) {
        Prescription p = findOwnedDraft(id, actor);
        if (request.validUntil() != null) {
            if (!request.validUntil().isAfter(LocalDate.now())) {
                throw new BadRequestException("validUntil doit etre dans le futur");
            }
            p.setValidUntil(request.validUntil());
        }
        if (request.notes() != null) {
            p.setNotes(request.notes());
        }
        p.setUpdatedAt(Instant.now());
        return toResponse(p);
    }

    @Transactional
    public void delete(UUID id, String actor) {
        Prescription p = findOwnedDraft(id, actor);
        prescriptions.delete(p);
    }

    @Transactional
    public PrescriptionResponse addItem(UUID id, ItemRequest request, String actor) {
        Prescription p = findOwnedDraft(id, actor);
        p.addItem(toItem(request));
        p.setUpdatedAt(Instant.now());
        prescriptions.flush();
        return toResponse(p);
    }

    @Transactional
    public PrescriptionResponse removeItem(UUID id, UUID itemId, String actor) {
        Prescription p = findOwnedDraft(id, actor);
        PrescriptionItem item = p.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Ligne introuvable : " + itemId));
        if (p.getItems().size() == 1) {
            throw new ConflictException("Une ordonnance doit conserver au moins une ligne");
        }
        p.removeItem(item);
        p.setUpdatedAt(Instant.now());
        return toResponse(p);
    }

    // ------------------------------------------------------------------ changements de statut

    @Transactional
    public PrescriptionResponse issue(UUID id, String actor) {
        Prescription p = findOwned(id, actor);
        changeStatus(p, PrescriptionStatus.ISSUED, actor);
        p.setIssuedAt(Instant.now());
        if (p.getValidUntil() == null) {
            p.setValidUntil(LocalDate.now().plusDays(DEFAULT_VALIDITY_DAYS));
        }
        enqueue(p, EVENT_ISSUED);
        return toResponse(p);
    }

    @Transactional
    public PrescriptionResponse cancel(UUID id, String actor) {
        Prescription p = findOwned(id, actor);
        changeStatus(p, PrescriptionStatus.CANCELLED, actor);
        enqueue(p, EVENT_CANCELLED);
        return toResponse(p);
    }

    /** Appele par l'evenement pharmacy.prescription.dispensed. Idempotent : les autres statuts sont ignores. */
    @Transactional
    public void markDispensed(UUID id, String actor) {
        Prescription p = prescriptions.findById(id).orElse(null);
        if (p == null) {
            log.warn("Delivrance recue pour une ordonnance inconnue : {}", id);
            return;
        }
        if (p.getStatus() != PrescriptionStatus.ISSUED) {
            log.info("Delivrance ignoree pour {} (statut {})", p.getReference(), p.getStatus());
            return;
        }
        changeStatus(p, PrescriptionStatus.DISPENSED, actor);
    }

    /** ISSUED -> EXPIRED quand validUntil est depassee. Retourne le nombre d'ordonnances expirees. */
    @Transactional
    public int expireOverdue() {
        List<Prescription> overdue = prescriptions
                .findByStatusAndValidUntilBefore(PrescriptionStatus.ISSUED, LocalDate.now());
        overdue.forEach(p -> changeStatus(p, PrescriptionStatus.EXPIRED, "system"));
        return overdue.size();
    }

    // ------------------------------------------------------------------ internes

    private Prescription find(UUID id) {
        return prescriptions.findById(id)
                .orElseThrow(() -> new NotFoundException("Ordonnance introuvable : " + id));
    }

    /** Seul le medecin auteur peut modifier, emettre ou annuler. */
    private Prescription findOwned(UUID id, String actor) {
        Prescription p = find(id);
        if (!p.getDoctorId().equals(actor)) {
            throw new ForbiddenException("Seul le medecin auteur peut effectuer cette operation");
        }
        return p;
    }

    private Prescription findOwnedDraft(UUID id, String actor) {
        Prescription p = findOwned(id, actor);
        if (p.getStatus() != PrescriptionStatus.DRAFT) {
            throw new ConflictException("Modification autorisee uniquement en DRAFT (statut actuel : " + p.getStatus() + ")");
        }
        return p;
    }

    private void changeStatus(Prescription p, PrescriptionStatus target, String actor) {
        PrescriptionStatus old = p.getStatus();
        if (!old.canTransitionTo(target)) {
            throw new ConflictException("Transition interdite : " + old + " -> " + target);
        }
        p.setStatus(target);
        p.setUpdatedAt(Instant.now());
        history.save(new PrescriptionStatusHistory(p.getId(), old, target, actor));
    }

    /** Ecrit l'evenement dans l'outbox, dans la meme transaction que le changement de statut. */
    private void enqueue(Prescription p, String eventType) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", p.getId().toString());
        payload.put("reference", p.getReference());
        if (EVENT_ISSUED.equals(eventType)) {
            payload.put("patientId", p.getPatientId());
            payload.put("doctorId", p.getDoctorId());
            payload.put("validUntil", String.valueOf(p.getValidUntil()));
            List<Map<String, Object>> items = new ArrayList<>();
            for (PrescriptionItem item : p.getItems()) {
                Map<String, Object> line = new LinkedHashMap<>();
                line.put("medicationId", item.getMedicationId());
                line.put("medicationName", item.getMedicationName());
                line.put("quantity", item.getQuantity());
                items.add(line);
            }
            payload.put("items", items);
        }
        try {
            outbox.save(new OutboxEvent(p.getId(), eventType, objectMapper.writeValueAsString(payload)));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Serialisation de l'evenement impossible", e);
        }
    }

    private PrescriptionItem toItem(ItemRequest request) {
        PrescriptionItem item = new PrescriptionItem();
        item.setMedicationId(request.medicationId());
        item.setMedicationName(request.medicationName());
        item.setDosage(request.dosage());
        item.setFrequency(request.frequency());
        item.setDurationDays(request.durationDays());
        item.setQuantity(request.quantity());
        item.setInstructions(request.instructions());
        return item;
    }

    private PrescriptionResponse toResponse(Prescription p) {
        List<ItemResponse> items = p.getItems().stream()
                .map(i -> new ItemResponse(i.getId(), i.getMedicationId(), i.getMedicationName(), i.getDosage(),
                        i.getFrequency(), i.getDurationDays(), i.getQuantity(), i.getInstructions()))
                .toList();
        return new PrescriptionResponse(p.getId(), p.getReference(), p.getPatientId(), p.getDoctorId(),
                p.getAppointmentId(), p.getStatus(), p.getIssuedAt(), p.getValidUntil(), p.getNotes(),
                p.getCreatedAt(), p.getUpdatedAt(), items);
    }
}
