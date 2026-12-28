import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PharmacyService, pharmacyError } from './pharmacy.service';

describe('PharmacyService', () => {
  let service: PharmacyService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PharmacyService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reads medications through the same-origin gateway API', () => {
    service.medications().subscribe((list) => expect(list).toEqual([]));
    const request = http.expectOne('/api/medications');
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('uses the stock entry endpoint and sends the operator', () => {
    const body = { quantity: 5, reason: 'Test', performedBy: 'amine' };
    service.moveStock('stock1', 'entry', body).subscribe();
    const request = http.expectOne('/api/stocks/stock1/entry');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ id: 'stock1', quantity: 5 });
  });

  it('does not mistake a fallback response for stock data', () => {
    service.stocks().subscribe({
      next: () => {
        throw new Error('Expected an error');
      },
      error: (e) => expect(e.message).toContain('did not return a list'),
    });
    http.expectOne('/api/stocks').flush({ degraded: true });
  });

  it('reports a forbidden write without claiming success', () => {
    service.createStock({ medicationId: 'med1', minimumQuantity: 2 }).subscribe({
      next: () => {
        throw new Error('Expected a 403');
      },
      error: (e) => expect(pharmacyError(e, true)).toContain('permission'),
    });
    http.expectOne('/api/stocks').flush(null, { status: 403, statusText: 'Forbidden' });
  });
});
