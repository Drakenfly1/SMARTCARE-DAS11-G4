package com.smartcare.eprescription.repository;

import com.smartcare.eprescription.domain.Prescription;
import com.smartcare.eprescription.domain.PrescriptionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface PrescriptionRepository
        extends JpaRepository<Prescription, UUID>, JpaSpecificationExecutor<Prescription> {

    List<Prescription> findByStatusAndValidUntilBefore(PrescriptionStatus status, LocalDate date);
}
