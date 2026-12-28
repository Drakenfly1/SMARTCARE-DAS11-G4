package com.smartcare.appointmentservicemangodb.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "appointments")
@CompoundIndex(name = "doctor_slot", def = "{'doctorId': 1, 'dateTime': 1}", unique = true,
        partialFilter = "{'status': {$in: ['SCHEDULED','CONFIRMED']}}")
public class Appointment {
    @Id
    private String id;
    private String patientId;
    private String doctorId;
    private LocalDateTime dateTime;
    private String status;   // e.g. SCHEDULED, CANCELLED, DONE
    private String reason;
}