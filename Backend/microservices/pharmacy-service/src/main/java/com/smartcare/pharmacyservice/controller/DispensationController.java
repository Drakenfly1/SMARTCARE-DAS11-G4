package com.smartcare.pharmacyservice.controller;

import com.smartcare.pharmacyservice.dto.DispensationResponse;
import com.smartcare.pharmacyservice.service.DispensationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/dispensations")
@PreAuthorize("hasAnyRole('PHARMACIEN', 'RESPONSABLE_PHARMACIE')")
public class DispensationController {
    private final DispensationService service;

    public DispensationController(DispensationService service) {
        this.service = service;
    }

    @PostMapping("/prescriptions/{id}/dispense")
    public ResponseEntity<DispensationResponse> dispense(@PathVariable UUID id,
                                                         @AuthenticationPrincipal Jwt jwt) {
        // Operator comes from the verified JWT, never from a caller-supplied body.
        String operator = jwt.getClaimAsString("preferred_username");
        if (operator == null || operator.isBlank()) {
            operator = jwt.getSubject();
        }
        if (operator == null || operator.isBlank()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing authenticated operator");
        }
        DispensationService.Result result = service.dispense(id, operator);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(DispensationResponse.from(result.dispensation()));
    }

    @GetMapping
    public Page<DispensationResponse> list(@RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return service.findAll(PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)),
                        Sort.by(Sort.Direction.DESC, "dispensedAt")))
                .map(DispensationResponse::from);
    }

    @GetMapping("/{id}")
    public DispensationResponse get(@PathVariable UUID id) {
        return DispensationResponse.from(service.findById(id));
    }
}
