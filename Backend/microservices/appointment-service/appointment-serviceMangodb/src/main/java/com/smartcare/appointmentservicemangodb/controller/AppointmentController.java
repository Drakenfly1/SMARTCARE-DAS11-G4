package com.smartcare.appointmentservicemangodb.controller;
import org.springframework.security.core.Authentication;
import com.smartcare.appointmentservicemangodb.client.PatientClient;
import com.smartcare.appointmentservicemangodb.model.Appointment;
import com.smartcare.appointmentservicemangodb.producer.AppointmentProducer;
import com.smartcare.appointmentservicemangodb.repository.AppointmentRepository;
import com.smartcare.appointmentservicemangodb.repository.DoctorRepository;
import com.smartcare.appointmentservicemangodb.service.DoctorProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;

import com.smartcare.appointmentservicemangodb.model.Doctor;
import com.smartcare.appointmentservicemangodb.event.AppointmentEventType;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private static final List<String> ACTIVE = List.of("SCHEDULED", "CONFIRMED");
    private final AppointmentRepository repository;
    private final DoctorRepository doctorRepository;
    private final DoctorProfileService doctorProfileService;
    private final PatientClient patientClient;
    private final AppointmentProducer appointmentProducer;
    private final MongoTemplate mongoTemplate;
    @Value("${server.port}")
    private String port;

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping
    public List<Appointment> getAll(@RequestParam(required = false) String patientId,
                                    @RequestParam(required = false) String doctorId,
                                    @RequestParam(required = false) String status,
                                    Authentication auth, @AuthenticationPrincipal Jwt jwt) {
        if (!hasRole(auth, "admin")) {
            if (hasRole(auth, "doctor")) {
                String ownDoctor = doctorProfileService.getOrCreate(jwt).getId();
                if (doctorId != null && !ownDoctor.equals(doctorId)) forbidden();
                doctorId = ownDoctor;
            } else {
                String ownPatient = currentPatientId();
                if (patientId != null && !ownPatient.equals(patientId)) forbidden();
                patientId = ownPatient;
            }
        }
        Query query = new Query();
        if (patientId != null) query.addCriteria(Criteria.where("patientId").is(patientId));
        if (doctorId != null) query.addCriteria(Criteria.where("doctorId").is(doctorId));
        if (status != null) query.addCriteria(Criteria.where("status").is(status.toUpperCase()));
        query.with(Sort.by("dateTime"));
        return mongoTemplate.find(query, Appointment.class);
    }
    @PreAuthorize("hasRole('doctor')")
    @GetMapping("/my")
    public List<Appointment> my(@AuthenticationPrincipal Jwt jwt) {
        Doctor doctor = doctorProfileService.getOrCreate(jwt);
        return repository.findByDoctorIdOrderByDateTime(doctor.getId());
    }
    @PreAuthorize("hasRole('user')")
    @GetMapping("/me")
    public List<Appointment> myPatientAppointments() {
        Query query = new Query(Criteria.where("patientId").is(currentPatientId()));
        query.with(Sort.by("dateTime"));
        return mongoTemplate.find(query, Appointment.class);
    }

    @PreAuthorize("hasRole('user')")
    @PostMapping("/me")
    @ResponseStatus(HttpStatus.CREATED)
    public Appointment bookForMyself(@RequestBody Appointment appointment) {
        // Never accept a caller-supplied patient ID for self-booking.
        appointment.setPatientId(currentPatientId(true));
        return saveAppointment(appointment);
    }

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping("/availability")
    public Map<String, Object> availability(
            @RequestParam String doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {

        if (!doctorRepository.existsById(doctorId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found");
        }

        List<LocalTime> taken = repository
                .findByDoctorIdAndDateTimeBetween(doctorId, date.atStartOfDay(), date.plusDays(1).atStartOfDay())
                .stream()
                .filter(a -> ACTIVE.contains(a.getStatus()))
                .map(a -> a.getDateTime().toLocalTime())
                .toList();

        List<String> free = new ArrayList<>();
        List<String> busy = new ArrayList<>();
        for (LocalTime t = LocalTime.of(9, 0); t.isBefore(LocalTime.of(17, 0)); t = t.plusMinutes(30)) {
            if (taken.contains(t)) {
                busy.add(t.toString());
            } else if (!date.atTime(t).isBefore(LocalDateTime.now())) {
                free.add(t.toString());
            }
        }
        return Map.of("doctorId", doctorId, "date", date.toString(), "free", free, "busy", busy);
    }

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping("/{id}")
    public ResponseEntity<Appointment> getById(@PathVariable String id,
                                               Authentication auth, @AuthenticationPrincipal Jwt jwt) {
        Appointment appointment = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
        checkAccess(appointment, auth, jwt);
        return ResponseEntity.ok(appointment);
    }

    @PreAuthorize("hasAnyRole('admin','user')")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Appointment create(@RequestBody Appointment appointment, Authentication auth) {
        if (!hasRole(auth, "admin") && !currentPatientId(true).equals(appointment.getPatientId())) {
            forbidden();
        }
        return saveAppointment(appointment);
    }

    private Appointment saveAppointment(Appointment appointment) {
        // 1. local rules first (no network call)
        if (appointment.getDateTime() == null
                || appointment.getDateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateTime must be in the future");
        }
        if (appointment.getDoctorId() == null
                || !doctorRepository.existsById(appointment.getDoctorId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found");
        }
        if (repository.existsByDoctorIdAndDateTimeAndStatusIn(
                appointment.getDoctorId(), appointment.getDateTime(), ACTIVE)) {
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

        appointment.setId(null);
        appointment.setStatus("SCHEDULED");
        Appointment saved = repository.save(appointment);

        /*appointmentProducer.sendNotification(
                "New appointment: patient " + saved.getPatientId()
                        + " with doctor " + saved.getDoctorId()
                        + " on " + saved.getDateTime());
*/
        appointmentProducer.sendNotification(AppointmentEventType.APPOINTMENT_CREATED, saved);
        return saved;
    }

    @PreAuthorize("hasAnyRole('admin','doctor')")
    @PutMapping("/{id}")
    public Appointment update(@PathVariable String id, @RequestBody Appointment changes,
                              Authentication auth, @AuthenticationPrincipal Jwt jwt) {
        checkDoctorOwnsIt(id, auth, jwt);
        Appointment existing = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));

        if (existing.getStatus().equals("DONE") || existing.getStatus().equals("CANCELLED")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A " + existing.getStatus() + " appointment cannot be modified");
        }
        boolean rescheduled = changes.getDateTime() != null
                && !changes.getDateTime().equals(existing.getDateTime());
        if (changes.getDateTime() != null) {
            if (changes.getDateTime().isBefore(LocalDateTime.now())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateTime must be in the future");
            }
            if (!changes.getDateTime().equals(existing.getDateTime())
                    && repository.existsByDoctorIdAndDateTimeAndStatusIn(existing.getDoctorId(), changes.getDateTime(), ACTIVE)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Doctor already has an appointment at this time");
            }
            existing.setDateTime(changes.getDateTime());
        }
        if (changes.getReason() != null) {
            existing.setReason(changes.getReason());
        }
        Appointment saved = repository.save(existing);
        if (rescheduled) {
            appointmentProducer.sendNotification(AppointmentEventType.APPOINTMENT_RESCHEDULED, saved);
        }
        return saved;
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

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @PatchMapping("/{id}/cancel")
    public Appointment cancel(@PathVariable String id, Authentication auth, @AuthenticationPrincipal Jwt jwt) {
        Appointment appointment = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
        checkAccess(appointment, auth, jwt);
        return changeStatus(id, List.of("SCHEDULED", "CONFIRMED"), "CANCELLED");
    }

    @PreAuthorize("hasAnyRole('admin','doctor')")
    @PatchMapping("/{id}/confirm")
    public Appointment confirm(@PathVariable String id, Authentication auth,
                               @AuthenticationPrincipal Jwt jwt) {
        checkDoctorOwnsIt(id, auth, jwt);
        return changeStatus(id, List.of("SCHEDULED"), "CONFIRMED");
    }

    @PreAuthorize("hasAnyRole('admin','doctor')")
    @PatchMapping("/{id}/complete")
    public Appointment complete(@PathVariable String id, Authentication auth,
                                @AuthenticationPrincipal Jwt jwt) {
        checkDoctorOwnsIt(id, auth, jwt);
        return changeStatus(id, List.of("CONFIRMED"), "DONE");
    }

    private Appointment changeStatus(String id, List<String> allowedFrom, String newStatus) {
        Appointment appointment = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
        if (!allowedFrom.contains(appointment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot change status from " + appointment.getStatus() + " to " + newStatus);
        }
        appointment.setStatus(newStatus);
        Appointment saved = repository.save(appointment);
        AppointmentEventType eventType = switch (newStatus) {
            case "CONFIRMED" -> AppointmentEventType.APPOINTMENT_CONFIRMED;
            case "CANCELLED" -> AppointmentEventType.APPOINTMENT_CANCELLED;
            case "DONE" -> AppointmentEventType.APPOINTMENT_COMPLETED;
            default -> throw new IllegalArgumentException("Unsupported appointment status: " + newStatus);
        };
        appointmentProducer.sendNotification(eventType, saved);
        return saved;
    }
    private String currentPatientId() {
        return currentPatientId(false);
    }

    private String currentPatientId(boolean requireComplete) {
        var profile = patientClient.getMyPatient();
        if (profile == null || profile.id() == null || profile.id() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid patient profile");
        }
        if (requireComplete && !profile.complete()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Complete the patient profile before booking");
        }
        return String.valueOf(profile.id());
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }

    private void checkAccess(Appointment appointment, Authentication auth, Jwt jwt) {
        if (hasRole(auth, "admin")) return;
        if (hasRole(auth, "doctor")) {
            if (!doctorProfileService.getOrCreate(jwt).getId().equals(appointment.getDoctorId())) forbidden();
        } else if (hasRole(auth, "user")) {
            if (!currentPatientId().equals(appointment.getPatientId())) forbidden();
        } else {
            forbidden();
        }
    }

    private void forbidden() {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access to this appointment is forbidden");
    }

    private void checkDoctorOwnsIt(String appointmentId, Authentication auth, Jwt jwt) {
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_admin"));
        if (isAdmin) {
            return;
        }
        Appointment appointment = repository.findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
        Doctor doctor = doctorProfileService.getOrCreate(jwt);
        if (!doctor.getId().equals(appointment.getDoctorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This appointment belongs to another doctor");
        }
    }

    @PreAuthorize("hasAnyRole('admin','user','doctor')")
    @GetMapping("/instance")
    public Map<String, String> instance() {
        return Map.of("service", "appointment-service", "port", port);
    }
}
