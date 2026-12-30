package com.smartcare.patientservice.controller;

import com.smartcare.patientservice.dto.PatientNotificationResponse;
import com.smartcare.patientservice.dto.PatientRequest;
import com.smartcare.patientservice.dto.PatientResponse;
import com.smartcare.patientservice.service.PatientNotificationService;
import com.smartcare.patientservice.service.PatientService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@RestController
@RequestMapping("/api/patients")
public class PatientController {

    private final PatientService patientService;
    private final PatientNotificationService notificationService;

    public PatientController(PatientService patientService, PatientNotificationService notificationService) {
        this.patientService = patientService;
        this.notificationService = notificationService;
    }

    @PreAuthorize("hasRole('user')")
    @GetMapping("/me")
    public PatientResponse myProfile(@AuthenticationPrincipal Jwt jwt) {
        return patientService.getOrCreateProfile(
                jwt.getSubject(),
                jwt.getClaimAsString("given_name"),
                jwt.getClaimAsString("family_name"),
                jwt.getClaimAsString("email"));
    }

    @PreAuthorize("hasRole('user')")
    @PutMapping("/me")
    public PatientResponse updateMyProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody PatientRequest request
    ) {
        patientService.getOrCreateProfile(
                jwt.getSubject(),
                jwt.getClaimAsString("given_name"),
                jwt.getClaimAsString("family_name"),
                jwt.getClaimAsString("email"));
        return patientService.updateProfile(jwt.getSubject(), request);
    }

    @PreAuthorize("hasRole('user')")
    @GetMapping("/me/notifications")
    public Page<PatientNotificationResponse> myNotifications(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        var pagination = PageRequest.of(normalizePage(page), normalizeSize(size));
        PatientResponse patient = myProfile(jwt);
        return notificationService.findByPatient(patient.id(), pagination);
    }

    @PreAuthorize("hasRole('admin')")
    @PostMapping
    public ResponseEntity<PatientResponse> create(@Valid @RequestBody PatientRequest request) {
        PatientResponse created = patientService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping
    public Page<PatientResponse> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return patientService.findAll(PageRequest.of(normalizePage(page), normalizeSize(size)));
    }

    @GetMapping("/search")
    public Page<PatientResponse> search(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String nationalId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return patientService.search(name, nationalId, PageRequest.of(normalizePage(page), normalizeSize(size)));
    }

    @PreAuthorize("hasAnyRole('admin','doctor') or (hasRole('user') and @patientService.ownsProfile(#p0, authentication.name))")
    @GetMapping("/{id}")
    public PatientResponse getById(@PathVariable Long id) {
        return patientService.getById(id);
    }

    @PreAuthorize("hasAnyRole('admin','doctor') or (hasRole('user') and @patientService.ownsProfile(#p0, authentication.name))")
    @GetMapping("/{id}/notifications")
    public Page<PatientNotificationResponse> notifications(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return notificationService.findByPatient(
                id, PageRequest.of(normalizePage(page), normalizeSize(size)));
    }

    @PreAuthorize("hasRole('admin')")
    @PutMapping("/{id}")
    public PatientResponse update(@PathVariable Long id, @Valid @RequestBody PatientRequest request) {
        return patientService.update(id, request);
    }

    @PreAuthorize("hasRole('admin')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        patientService.delete(id);
        return ResponseEntity.noContent().build();
    }

    private int normalizePage(int page) {
        if (page < 0) {
            throw new IllegalArgumentException("page must be zero or greater");
        }
        return page;
    }

    private int normalizeSize(int size) {
        if (size < 1 || size > 100) {
            throw new IllegalArgumentException("size must be between 1 and 100");
        }
        return size;
    }
}
