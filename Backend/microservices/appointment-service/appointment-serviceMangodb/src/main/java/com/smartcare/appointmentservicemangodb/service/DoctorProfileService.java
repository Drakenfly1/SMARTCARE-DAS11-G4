package com.smartcare.appointmentservicemangodb.service;

import com.smartcare.appointmentservicemangodb.model.Doctor;
import com.smartcare.appointmentservicemangodb.repository.DoctorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class DoctorProfileService {

    private final DoctorRepository repository;

    public Doctor getOrCreate(Jwt jwt) {
        String emailClaim = jwt.getClaimAsString("email");
        if (emailClaim == null || emailClaim.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A Keycloak email is required");
        }
        String email = emailClaim.trim().toLowerCase();

        Doctor existing = repository.findByEmail(email).orElse(null);
        if (existing != null) {
            return existing;
        }

        Doctor doctor = new Doctor();
        String firstName = jwt.getClaimAsString("given_name");
        String username = jwt.getClaimAsString("preferred_username");
        doctor.setFirstName(firstName == null || firstName.isBlank()
                ? (username == null || username.isBlank() ? "Doctor" : username)
                : firstName.trim());
        String lastName = jwt.getClaimAsString("family_name");
        doctor.setLastName(lastName == null ? "" : lastName.trim());
        doctor.setSpecialty("");
        doctor.setEmail(email);

        try {
            return repository.save(doctor);
        } catch (DuplicateKeyException exception) {
            return repository.findByEmail(email).orElseThrow(() -> exception);
        }
    }
}
