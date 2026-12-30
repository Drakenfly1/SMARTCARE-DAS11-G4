package com.smartcare.pharmacyservice.service;

import com.smartcare.pharmacyservice.dto.PrescriptionItemSummary;
import com.smartcare.pharmacyservice.dto.PrescriptionSummary;
import com.smartcare.pharmacyservice.dto.StockMovementRequest;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.model.Medication;
import com.smartcare.pharmacyservice.model.Stock;
import com.smartcare.pharmacyservice.repository.DispensationRepository;
import com.smartcare.pharmacyservice.repository.MedicationRepository;
import com.smartcare.pharmacyservice.repository.StockRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DispensationServiceTest {
    private final DispensationRepository dispensations = mock(DispensationRepository.class);
    private final PrescriptionVerificationService verification = mock(PrescriptionVerificationService.class);
    private final MedicationRepository medications = mock(MedicationRepository.class);
    private final StockRepository stocks = mock(StockRepository.class);
    private final StockMovementService movements = mock(StockMovementService.class);
    private final PlatformTransactionManager tx = mock(PlatformTransactionManager.class);
    private final SimpleTransactionStatus txStatus = new SimpleTransactionStatus();
    private final DispensationService service = new DispensationService(dispensations, verification,
            medications, stocks, movements, tx);
    private final UUID id = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(tx.getTransaction(any())).thenReturn(txStatus);
        when(dispensations.findById(id.toString())).thenReturn(Optional.empty());
    }

    private void issued(List<PrescriptionItemSummary> items) {
        when(verification.getSummary(id)).thenReturn(new PrescriptionSummary(id, "RX", "ISSUED",
                LocalDate.now().plusDays(1), items));
    }

    private void available(String medicationId, String stockId) {
        Medication medication = new Medication();
        medication.setExpirationDate(LocalDate.now().plusDays(1));
        when(medications.findById(medicationId)).thenReturn(Optional.of(medication));
        Stock stock = new Stock();
        stock.setId(stockId);
        when(stocks.findByMedicationId(medicationId)).thenReturn(Optional.of(stock));
    }

    @Test
    void aggregatesDuplicateMedicationLinesAndUsesAuthenticatedOperator() {
        issued(List.of(new PrescriptionItemSummary("m1", 2), new PrescriptionItemSummary("m1", 4)));
        available("m1", "s1");
        var result = service.dispense(id, "hallo");
        assertTrue(result.created());
        assertEquals(id.toString(), result.dispensation().id());
        assertEquals(List.of(new Dispensation.Item("m1", 6)), result.dispensation().items());
        assertNull(result.dispensation().publishedAt());
        verify(dispensations).insert(result.dispensation());
        verify(movements).exit("s1", new StockMovementRequest(6, "Dispensation RX", "hallo"));
        verify(tx).commit(txStatus);
    }

    @Test
    void returnsExistingDispensationWithoutAnotherDecrementOrNetworkCall() {
        var previous = new Dispensation(id.toString(), "RX", "hallo", Instant.now(),
                List.of(new Dispensation.Item("m1", 6)), UUID.randomUUID().toString(), null);
        when(dispensations.findById(id.toString())).thenReturn(Optional.of(previous));
        var result = service.dispense(id, "hallo");
        assertFalse(result.created());
        assertEquals(previous, result.dispensation());
        verifyNoInteractions(movements, verification, tx);
        verify(dispensations, never()).insert(any(Dispensation.class));
    }

    @Test
    void rejectedStatusNeverChangesStock() {
        when(verification.getSummary(id)).thenReturn(new PrescriptionSummary(id, "RX", "CANCELLED",
                LocalDate.now().plusDays(1), List.of(new PrescriptionItemSummary("m1", 6))));
        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ResponseStatusException.class, () -> service.dispense(id, "hallo")).getStatusCode());
        verifyNoInteractions(movements, tx);
        verify(dispensations, never()).insert(any(Dispensation.class));
    }

    @Test
    void requestsRollbackWhenSecondStockMovementFails() {
        issued(List.of(new PrescriptionItemSummary("m1", 2), new PrescriptionItemSummary("m2", 4)));
        available("m1", "s1");
        available("m2", "s2");
        when(movements.exit(eq("s2"), any())).thenThrow(
                new ResponseStatusException(HttpStatus.CONFLICT, "Stock insuffisant"));
        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ResponseStatusException.class, () -> service.dispense(id, "hallo")).getStatusCode());
        verify(movements).exit(eq("s1"), any());
        verify(tx).rollback(txStatus);
        verify(tx, never()).commit(any());
        // Real all-or-nothing behavior still needs a replica-set integration test.
    }

    @Test
    void invalidQuantityRejectedBeforeAnyStockChange() {
        issued(List.of(new PrescriptionItemSummary("m1", -1)));
        assertEquals(HttpStatus.BAD_GATEWAY,
                assertThrows(ResponseStatusException.class, () -> service.dispense(id, "hallo")).getStatusCode());
        verifyNoInteractions(movements, tx);
    }
}
