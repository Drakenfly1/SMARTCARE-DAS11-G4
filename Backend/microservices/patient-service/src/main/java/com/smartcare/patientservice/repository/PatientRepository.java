package com.smartcare.patientservice.repository;

import com.smartcare.patientservice.model.Patient;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    boolean existsByNationalId(String nationalId);

    boolean existsByNationalIdAndIdNot(String nationalId, Long id);

    Optional<Patient> findByKeycloakSubject(String keycloakSubject);

    @Query("""
            select p from Patient p
            where (:name is null
                or lower(p.firstName) like lower(concat('%', :name, '%'))
                or lower(p.lastName) like lower(concat('%', :name, '%'))
                or lower(concat(concat(coalesce(p.firstName, ''), ' '), coalesce(p.lastName, ''))) like lower(concat('%', :name, '%'))
                or lower(concat(concat(coalesce(p.lastName, ''), ' '), coalesce(p.firstName, ''))) like lower(concat('%', :name, '%')))
              and (:nationalId is null
                or lower(p.nationalId) like lower(concat('%', :nationalId, '%')))
            """)
    Page<Patient> search(
            @Param("name") String name,
            @Param("nationalId") String nationalId,
            Pageable pageable
    );
}
