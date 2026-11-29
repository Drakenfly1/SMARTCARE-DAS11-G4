package com.smartcare.eprescription.repository;

import com.smartcare.eprescription.domain.PrescriptionStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface StatusHistoryRepository extends JpaRepository<PrescriptionStatusHistory, UUID> {

    List<PrescriptionStatusHistory> findByPrescriptionIdOrderByChangedAtAsc(UUID prescriptionId);
}
