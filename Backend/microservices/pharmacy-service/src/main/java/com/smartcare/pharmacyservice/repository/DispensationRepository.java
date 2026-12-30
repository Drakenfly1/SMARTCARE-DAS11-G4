package com.smartcare.pharmacyservice.repository;

import com.smartcare.pharmacyservice.model.Dispensation;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface DispensationRepository extends MongoRepository<Dispensation, String> {
    List<Dispensation> findTop20ByPublishedAtIsNullOrderByDispensedAtAsc();
}
