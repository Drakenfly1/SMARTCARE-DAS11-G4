package com.smartcare.pharmacyservice.service;

import com.smartcare.pharmacyservice.client.PrescriptionClient;
import com.smartcare.pharmacyservice.dto.PrescriptionSummary;
import feign.FeignException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PrescriptionVerificationServiceTest {
    private final PrescriptionClient client = mock(PrescriptionClient.class);
    private final PrescriptionVerificationService service = new PrescriptionVerificationService(client);
    private final UUID id = UUID.randomUUID();

    @Test
    void onlyIssuedAndUnexpiredPassesStatusCheck() {
        LocalDate future = LocalDate.now().plusDays(1);
        when(client.getPrescription(id)).thenReturn(new PrescriptionSummary(id, "RX", "ISSUED", future));
        assertTrue(service.verify(id).issuedAndNotExpired());
        when(client.getPrescription(id)).thenReturn(new PrescriptionSummary(id, "RX", "CANCELLED", future));
        assertFalse(service.verify(id).issuedAndNotExpired());
        when(client.getPrescription(id)).thenReturn(
                new PrescriptionSummary(id, "RX", "ISSUED", LocalDate.now().minusDays(1)));
        assertFalse(service.verify(id).issuedAndNotExpired());
        when(client.getPrescription(id)).thenReturn(new PrescriptionSummary(id, "RX", "ISSUED", null));
        assertFalse(service.verify(id).issuedAndNotExpired());
    }

    @Test
    void remoteErrorsAreNotConvertedToSuccessfulVerification() {
        FeignException failure = mock(FeignException.class);
        when(client.getPrescription(id)).thenThrow(failure);
        when(failure.status()).thenReturn(404);
        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ResponseStatusException.class, () -> service.verify(id)).getStatusCode());
        when(failure.status()).thenReturn(403);
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ResponseStatusException.class, () -> service.verify(id)).getStatusCode());
        when(failure.status()).thenReturn(503);
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,
                assertThrows(ResponseStatusException.class, () -> service.verify(id)).getStatusCode());
    }

    @Test
    void rejectsMissingOrMismatchedResponse() {
        when(client.getPrescription(id)).thenReturn(null);
        assertEquals(HttpStatus.BAD_GATEWAY,
                assertThrows(ResponseStatusException.class, () -> service.verify(id)).getStatusCode());
        when(client.getPrescription(id)).thenReturn(new PrescriptionSummary(
                UUID.randomUUID(), "RX", "ISSUED", LocalDate.now()));
        assertEquals(HttpStatus.BAD_GATEWAY,
                assertThrows(ResponseStatusException.class, () -> service.verify(id)).getStatusCode());
    }
}
