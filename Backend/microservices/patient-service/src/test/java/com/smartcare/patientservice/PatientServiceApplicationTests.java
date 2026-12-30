package com.smartcare.patientservice;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcare.patientservice.consumer.AppointmentConsumer;
import com.smartcare.patientservice.dto.AppointmentEvent;
import com.smartcare.patientservice.model.AppointmentEventType;
import com.smartcare.patientservice.repository.PatientRepository;
import com.smartcare.patientservice.repository.PatientNotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "spring.rabbitmq.listener.simple.auto-startup=false"
})
@AutoConfigureMockMvc
class PatientServiceApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private PatientNotificationRepository notificationRepository;

    @Autowired
    private AppointmentConsumer appointmentConsumer;

    @BeforeEach
    void clearPatients() {
        notificationRepository.deleteAll();
        patientRepository.deleteAll();
    }

    @Test
    void createsAndRetrievesPatient() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(patientJson("Alice", "NAT-001")))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.firstName").value("Alice"))
                .andExpect(jsonPath("$.nationalId").value("NAT-001"))
                .andReturn();

        JsonNode created = objectMapper.readTree(result.getResponse().getContentAsString());
        mockMvc.perform(get("/api/patients/{id}", created.get("id").asLong()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("alice@example.com"));
    }

    @Test
    void listsAndSearchesPatientsWithPagination() throws Exception {
        createPatient("Alice", "NAT-001");
        createPatient("Bob", "NAT-002");

        mockMvc.perform(get("/api/patients").param("page", "0").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.page.totalElements").value(2));

        mockMvc.perform(get("/api/patients/search")
                        .param("name", "ali")
                        .param("nationalId", "nat-001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].firstName").value("Alice"));
    }

    @Test
    void updatesAndDeletesPatient() throws Exception {
        long id = createPatient("Alice", "NAT-001");

        mockMvc.perform(put("/api/patients/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(patientJson("Alicia", "NAT-001")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Alicia"));

        mockMvc.perform(delete("/api/patients/{id}", id))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/patients/{id}", id))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsDuplicateNationalIdAndInvalidPatient() throws Exception {
        createPatient("Alice", "NAT-001");

        mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(patientJson("Bob", "NAT-001")))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"\",\"lastName\":\"Doe\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void storesAppointmentEventsOnceAndExposesPatientHistory() throws Exception {
        long patientId = createPatient("Alice", "NAT-001");
        AppointmentEvent event = new AppointmentEvent(
                "3d0abf14-d087-4c0b-9587-07c9f9fa0001",
                AppointmentEventType.APPOINTMENT_CONFIRMED,
                "appointment-123",
                Long.toString(patientId),
                java.time.LocalDateTime.parse("2027-02-10T10:00:00"));
        String payload = objectMapper.writeValueAsString(event);

        appointmentConsumer.receiveNotification(payload);
        appointmentConsumer.receiveNotification(payload);

        mockMvc.perform(get("/api/patients/{id}/notifications", patientId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].eventId").value("3d0abf14-d087-4c0b-9587-07c9f9fa0001"))
                .andExpect(jsonPath("$.content[0].type").value("APPOINTMENT_CONFIRMED"))
                .andExpect(jsonPath("$.content[0].appointmentId").value("appointment-123"))
                .andExpect(jsonPath("$.content[0].appointmentDateTime").value("2027-02-10T10:00:00"));
    }

    private long createPatient(String firstName, String nationalId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(patientJson(firstName, nationalId)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private String patientJson(String firstName, String nationalId) {
        return """
                {
                  "firstName": "%s",
                  "lastName": "Patient",
                  "birthDate": "1990-01-01",
                  "gender": "FEMALE",
                  "phone": "+21612345678",
                  "email": "alice@example.com",
                  "address": "Tunis",
                  "nationalId": "%s",
                  "insuranceProvider": "SmartCare",
                  "insurancePolicyNumber": "POLICY-001"
                }
                """.formatted(firstName, nationalId);
    }
}
