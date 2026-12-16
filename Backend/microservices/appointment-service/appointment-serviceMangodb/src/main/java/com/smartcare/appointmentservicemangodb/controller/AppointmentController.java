package com.smartcare.appointmentservicemangodb.controller;

import com.smartcare.appointmentservicemangodb.model.Appointment;
import com.smartcare.appointmentservicemangodb.repository.AppointmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.smartcare.appointmentservicemangodb.client.PatientClient;
import feign.FeignException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import com.smartcare.appointmentservicemangodb.producer.AppointmentProducer;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentRepository repository;
    private final PatientClient patientClient;
    private final AppointmentProducer appointmentProducer;

    @Value("${server.port}")
    private String port;
    @PutMapping("/{id}")
    public ResponseEntity<Appointment> update(@PathVariable String id,
                                              @RequestBody Appointment appointment) {
        return repository.findById(id)
                .map(existing -> {
                    appointment.setId(id);
                    return ResponseEntity.ok(repository.save(appointment));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('admin')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
    @PreAuthorize("hasAnyRole('admin','user')")
    @GetMapping
    public List<Appointment> getAll() {
        return repository.findAll();
    }
    @PreAuthorize("hasAnyRole('admin','user')")
    @GetMapping("/{id}")
    public ResponseEntity<Appointment> getById(@PathVariable String id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Appointment create(@RequestBody Appointment appointment) {
        // 1. local rules first (cheap, no network call)
        if (appointment.getDateTime() == null
                || appointment.getDateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateTime must be in the future");
        }
        if (repository.existsByDoctorIdAndDateTime(appointment.getDoctorId(), appointment.getDateTime())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Doctor already has an appointment at this time");
        }

        // 2. remote rule: the patient must exist (errors handled by RemoteErrorHandler)
        Long patientId;
        try {
            patientId = Long.valueOf(appointment.getPatientId());
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "patientId must be a number");
        }
        patientClient.getPatientById(patientId);

        if (appointment.getStatus() == null) {
            appointment.setStatus("SCHEDULED");
        }
        Appointment saved = repository.save(appointment);

        appointmentProducer.sendNotification(
                "New appointment: patient " + saved.getPatientId()
                        + " with doctor " + saved.getDoctorId()
                        + " on " + saved.getDateTime());

        return saved;
    }

    @PreAuthorize("hasAnyRole('admin','user')")
    // Will be used later to see WHICH instance answered (load balancing proof)
    @GetMapping("/instance")
    public Map<String, String> instance() {
        return Map.of("service", "appointment-service", "port", port);
    }
}