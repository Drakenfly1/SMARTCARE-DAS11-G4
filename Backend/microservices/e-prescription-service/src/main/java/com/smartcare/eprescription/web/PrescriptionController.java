package com.smartcare.eprescription.web;

import com.smartcare.eprescription.domain.PrescriptionStatus;
import com.smartcare.eprescription.dto.CreatePrescriptionRequest;
import com.smartcare.eprescription.dto.ItemRequest;
import com.smartcare.eprescription.dto.PageResponse;
import com.smartcare.eprescription.dto.PrescriptionResponse;
import com.smartcare.eprescription.dto.StatusHistoryResponse;
import com.smartcare.eprescription.dto.UpdatePrescriptionRequest;
import com.smartcare.eprescription.security.CurrentUser;
import com.smartcare.eprescription.service.PrescriptionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/prescriptions")
public class PrescriptionController {

    private final PrescriptionService service;
    private final CurrentUser currentUser;

    public PrescriptionController(PrescriptionService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PrescriptionResponse create(@Valid @RequestBody CreatePrescriptionRequest request) {
        return service.create(request, currentUser.id());
    }

    @GetMapping
    public PageResponse<PrescriptionResponse> search(
            @RequestParam(required = false) String patientId,
            @RequestParam(required = false) PrescriptionStatus status,
            @RequestParam(required = false) String doctorId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        return service.search(patientId, status, doctorId,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/{id}")
    public PrescriptionResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PutMapping("/{id}")
    public PrescriptionResponse update(@PathVariable UUID id, @Valid @RequestBody UpdatePrescriptionRequest request) {
        return service.update(id, request, currentUser.id());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id, currentUser.id());
    }

    @PostMapping("/{id}/items")
    @ResponseStatus(HttpStatus.CREATED)
    public PrescriptionResponse addItem(@PathVariable UUID id, @Valid @RequestBody ItemRequest request) {
        return service.addItem(id, request, currentUser.id());
    }

    @DeleteMapping("/{id}/items/{itemId}")
    public PrescriptionResponse removeItem(@PathVariable UUID id, @PathVariable UUID itemId) {
        return service.removeItem(id, itemId, currentUser.id());
    }

    @PostMapping("/{id}/issue")
    public PrescriptionResponse issue(@PathVariable UUID id) {
        return service.issue(id, currentUser.id());
    }

    @PostMapping("/{id}/cancel")
    public PrescriptionResponse cancel(@PathVariable UUID id) {
        return service.cancel(id, currentUser.id());
    }

    @GetMapping("/{id}/history")
    public List<StatusHistoryResponse> history(@PathVariable UUID id) {
        return service.history(id);
    }
}
