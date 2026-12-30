package com.smartcare.patientservice.service;

import com.smartcare.patientservice.dto.PatientRequest;
import com.smartcare.patientservice.dto.PatientResponse;
import com.smartcare.patientservice.exception.DuplicateNationalIdException;
import com.smartcare.patientservice.exception.PatientNotFoundException;
import com.smartcare.patientservice.model.Patient;
import com.smartcare.patientservice.repository.PatientRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class PatientService {

    private final PatientRepository patientRepository;

    public PatientService(PatientRepository patientRepository) {
        this.patientRepository = patientRepository;
    }

    public PatientResponse create(PatientRequest request) {
        if (patientRepository.existsByNationalId(request.nationalId())) {
            throw new DuplicateNationalIdException();
        }

        Patient patient = new Patient();
        apply(request, patient);
        return PatientResponse.from(patientRepository.saveAndFlush(patient));
    }

    @Transactional(readOnly = true)
    public boolean ownsProfile(Long id, String keycloakSubject) {
        if (id == null || !StringUtils.hasText(keycloakSubject)) {
            return false;
        }
        return patientRepository.findByKeycloakSubject(keycloakSubject)
                .map(patient -> id.equals(patient.getId()))
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public PatientResponse getById(Long id) {
        return PatientResponse.from(findPatient(id));
    }

    @Transactional
    public PatientResponse getOrCreateProfile(
            String keycloakSubject,
            String firstName,
            String lastName,
            String email
    ) {
        if (!StringUtils.hasText(keycloakSubject)) {
            throw new IllegalArgumentException("The authenticated account is missing its subject");
        }
        String subject = keycloakSubject.trim();
        return patientRepository.findByKeycloakSubject(subject)
                .map(PatientResponse::from)
                .orElseGet(() -> {
                    Patient patient = new Patient();
                    patient.setKeycloakSubject(subject);
                    patient.setFirstName(normalize(firstName));
                    patient.setLastName(normalize(lastName));
                    patient.setEmail(normalize(email));
                    return PatientResponse.from(patientRepository.saveAndFlush(patient));
                });
    }

    public PatientResponse updateProfile(String keycloakSubject, PatientRequest request) {
        Patient patient = patientRepository.findByKeycloakSubject(keycloakSubject.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient profile not found"));
        return update(patient.getId(), request);
    }

    @Transactional(readOnly = true)
    public Page<PatientResponse> findAll(Pageable pageable) {
        return patientRepository.findAll(pageable).map(PatientResponse::from);
    }

    @Transactional(readOnly = true)
    public Page<PatientResponse> search(String name, String nationalId, Pageable pageable) {
        return patientRepository.search(normalize(name), normalize(nationalId), pageable)
                .map(PatientResponse::from);
    }

    public PatientResponse update(Long id, PatientRequest request) {
        Patient patient = findPatient(id);
        if (patientRepository.existsByNationalIdAndIdNot(request.nationalId(), id)) {
            throw new DuplicateNationalIdException();
        }

        apply(request, patient);
        try {
            return PatientResponse.from(patientRepository.saveAndFlush(patient));
        } catch (DataIntegrityViolationException exception) {
            throw new DuplicateNationalIdException();
        }
    }

    public void delete(Long id) {
        patientRepository.delete(findPatient(id));
    }

    private Patient findPatient(Long id) {
        return patientRepository.findById(id).orElseThrow(() -> new PatientNotFoundException(id));
    }

    private void apply(PatientRequest request, Patient patient) {
        patient.setFirstName(request.firstName().trim());
        patient.setLastName(request.lastName().trim());
        patient.setBirthDate(request.birthDate());
        patient.setGender(request.gender());
        patient.setPhone(request.phone());
        patient.setEmail(request.email());
        patient.setAddress(request.address());
        patient.setNationalId(request.nationalId().trim());
        patient.setInsuranceProvider(request.insuranceProvider());
        patient.setInsurancePolicyNumber(request.insurancePolicyNumber());
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
