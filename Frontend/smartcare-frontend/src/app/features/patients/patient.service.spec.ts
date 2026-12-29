import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { config } from '../../config';
import { PatientService } from './patient.service';

describe('PatientService', () => {
  let service: PatientService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PatientService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PatientService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests the filtered, paginated patient list from the gateway', () => {
    service.getPatients(2, 10, ' Ana ', ' 123 ').subscribe();

    const request = http.expectOne(
      `${config.apiUrl}/api/patients/search?page=2&size=10&name=Ana&nationalId=123`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 2, size: 10, totalElements: 0, totalPages: 0 });
  });

  it('shares the in-flight current-profile request between callers', () => {
    const profiles: unknown[] = [];
    service.getMyProfile().subscribe((profile) => profiles.push(profile));
    service.getMyProfile().subscribe((profile) => profiles.push(profile));

    const request = http.expectOne(`${config.apiUrl}/api/patients/me`);
    expect(request.request.method).toBe('GET');
    request.flush({
      id: 7,
      firstName: 'Test',
      lastName: 'Patient',
      birthDate: null,
      gender: null,
      phone: null,
      email: null,
      address: null,
      nationalId: null,
      insuranceProvider: null,
      insurancePolicyNumber: null,
      createdAt: '2026-12-29T00:00:00',
    });
    expect(profiles).toHaveLength(2);
    expect(profiles[0]).toEqual(profiles[1]);
  });

  it('surfaces a degraded gateway response instead of treating it as a successful create', () => {
    let receivedError = '';
    service
      .create({
        firstName: 'Ada',
        lastName: 'Lovelace',
        birthDate: '1815-12-10',
        gender: 'FEMALE',
        phone: null,
        email: null,
        address: null,
        nationalId: '123456',
        insuranceProvider: null,
        insurancePolicyNumber: null,
      })
      .subscribe({ error: (error: Error) => (receivedError = error.message) });

    const request = http.expectOne(`${config.apiUrl}/api/patients`);
    expect(request.request.method).toBe('POST');
    request.flush({ message: 'Patient service is temporarily unavailable', degraded: true });
    expect(receivedError).toBe('Patient service is temporarily unavailable');
  });
});
