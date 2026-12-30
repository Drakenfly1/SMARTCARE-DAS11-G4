package com.smartcare.patientservice.service;

import com.smartcare.patientservice.dto.PatientResponse;
import com.smartcare.patientservice.model.Patient;
import com.smartcare.patientservice.repository.PatientRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientProfileServiceTest {

    @Mock
    private PatientRepository patientRepository;

    @InjectMocks
    private PatientService patientService;

    @Test
    void createsAnIncompleteProfileFromKeycloakClaimsWhenMissing() {
        when(patientRepository.findByKeycloakSubject("keycloak-user-1")).thenReturn(Optional.empty());
        when(patientRepository.saveAndFlush(any(Patient.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        PatientResponse profile = patientService.getOrCreateProfile(
                "keycloak-user-1", "Ada", "Lovelace", "ada@example.com");

        assertEquals("Ada", profile.firstName());
        assertEquals("Lovelace", profile.lastName());
        assertEquals("ada@example.com", profile.email());
        assertNull(profile.birthDate());
        assertNull(profile.gender());
        assertNull(profile.nationalId());
        verify(patientRepository).saveAndFlush(any(Patient.class));
    }

    @Test
    void reusesAnExistingProfileForTheSameKeycloakSubject() {
        Patient existing = new Patient();
        existing.setFirstName("Ada");
        existing.setLastName("Lovelace");
        existing.setNationalId("NAT-123");
        existing.setKeycloakSubject("keycloak-user-1");
        when(patientRepository.findByKeycloakSubject("keycloak-user-1"))
                .thenReturn(Optional.of(existing));

        PatientResponse profile = patientService.getOrCreateProfile(
                "keycloak-user-1", "Changed", "Name", "changed@example.com");

        assertEquals("Ada", profile.firstName());
        assertEquals("NAT-123", profile.nationalId());
        verify(patientRepository, never()).saveAndFlush(any(Patient.class));
    }
}
