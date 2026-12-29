package com.smartcare.appointmentservicemangodb.service;

import com.smartcare.appointmentservicemangodb.model.Doctor;
import com.smartcare.appointmentservicemangodb.repository.DoctorRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorProfileServiceTest {

    @Mock
    private DoctorRepository repository;

    @InjectMocks
    private DoctorProfileService service;

    @Test
    void createsDoctorProfileFromKeycloakClaimsWhenMissing() {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "none")
                .claim("email", "Doctor@Example.com")
                .claim("given_name", "Ada")
                .claim("family_name", "Lovelace")
                .claim("preferred_username", "ada")
                .build();
        when(repository.findByEmail("doctor@example.com")).thenReturn(Optional.empty());
        when(repository.save(any(Doctor.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Doctor doctor = service.getOrCreate(jwt);

        assertEquals("Ada", doctor.getFirstName());
        assertEquals("Lovelace", doctor.getLastName());
        assertEquals("", doctor.getSpecialty());
        assertEquals("doctor@example.com", doctor.getEmail());
        verify(repository).save(doctor);
    }

    @Test
    void returnsExistingProfileWithoutOverwritingCompletedDetails() {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "none")
                .claim("email", "doctor@example.com")
                .claim("given_name", "Different")
                .build();
        Doctor existing = new Doctor();
        existing.setFirstName("Ada");
        existing.setLastName("Lovelace");
        existing.setSpecialty("Mathematics");
        existing.setEmail("doctor@example.com");
        when(repository.findByEmail("doctor@example.com")).thenReturn(Optional.of(existing));

        Doctor doctor = service.getOrCreate(jwt);

        assertSame(existing, doctor);
        assertEquals("Mathematics", doctor.getSpecialty());
        verify(repository, never()).save(any(Doctor.class));
    }
}
