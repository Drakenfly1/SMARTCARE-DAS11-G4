package com.smartcare.patientservice.repository;

import com.smartcare.patientservice.model.PatientNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PatientNotificationRepository extends JpaRepository<PatientNotification, Long> {

    boolean existsByEventId(String eventId);

    Page<PatientNotification> findByPatientIdOrderByReceivedAtDesc(Long patientId, Pageable pageable);
}
