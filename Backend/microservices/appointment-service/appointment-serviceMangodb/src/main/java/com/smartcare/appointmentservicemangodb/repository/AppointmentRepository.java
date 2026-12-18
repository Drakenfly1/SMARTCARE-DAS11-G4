package com.smartcare.appointmentservicemangodb.repository;

import com.smartcare.appointmentservicemangodb.model.Appointment;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AppointmentRepository extends MongoRepository<Appointment, String> {
    boolean existsByDoctorIdAndDateTimeAndStatusIn(
            String doctorId, java.time.LocalDateTime dateTime, java.util.Collection<String> statuses);
    java.util.List<Appointment> findByDoctorIdOrderByDateTime(String doctorId);
    java.util.List<Appointment> findByDoctorIdAndDateTimeBetween(
            String doctorId, java.time.LocalDateTime from, java.time.LocalDateTime to);
}