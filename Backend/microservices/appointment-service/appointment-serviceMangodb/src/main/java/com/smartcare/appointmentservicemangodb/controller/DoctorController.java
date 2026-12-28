package com.smartcare.appointmentservicemangodb.controller;

import com.smartcare.appointmentservicemangodb.model.Doctor;
import com.smartcare.appointmentservicemangodb.repository.DoctorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/doctors")
@RequiredArgsConstructor
public class DoctorController {

    private final DoctorRepository repository;

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping
    public List<Doctor> getAll() {
        return repository.findAll();
    }

    @PreAuthorize("hasRole('doctor')")
    @GetMapping("/me")
    public Doctor me(@AuthenticationPrincipal Jwt jwt) {
        return currentDoctor(jwt);
    }

    @PreAuthorize("hasRole('doctor')")
    @PutMapping("/me")
    public Doctor updateMe(@AuthenticationPrincipal Jwt jwt, @RequestBody Doctor changes) {
        Doctor me = currentDoctor(jwt);
        // the email is the link with the Keycloak login, so it cannot be changed here
        if (changes.getFirstName() != null) me.setFirstName(changes.getFirstName());
        if (changes.getLastName() != null) me.setLastName(changes.getLastName());
        if (changes.getSpecialty() != null) me.setSpecialty(changes.getSpecialty());
        return repository.save(me);
    }

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping("/{id}")
    public Doctor getById(@PathVariable String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
    }

    @PreAuthorize("hasRole('admin')")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Doctor create(@RequestBody Doctor doctor) {
        doctor.setId(null);
        doctor.setEmail(cleanEmail(doctor.getEmail()));
        if (repository.existsByEmail(doctor.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A doctor with this email already exists");
        }
        return repository.save(doctor);
    }

    @PreAuthorize("hasRole('admin')")
    @PutMapping("/{id}")
    public Doctor update(@PathVariable String id, @RequestBody Doctor doctor) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found");
        }
        doctor.setEmail(cleanEmail(doctor.getEmail()));
        repository.findByEmail(doctor.getEmail()).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A doctor with this email already exists");
            }
        });
        doctor.setId(id);
        return repository.save(doctor);
    }

    @PreAuthorize("hasRole('admin')")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found");
        }
        repository.deleteById(id);
    }

    private Doctor currentDoctor(Jwt jwt) {
        return repository.findByEmail(jwt.getClaimAsString("email"))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No doctor profile for this account"));
    }

    // Keycloak stores emails in lowercase, so we do the same
    private String cleanEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email is required");
        }
        return email.trim().toLowerCase();
    }
}