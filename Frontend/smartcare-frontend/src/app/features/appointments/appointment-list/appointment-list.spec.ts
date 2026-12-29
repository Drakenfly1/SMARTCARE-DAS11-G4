import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../auth/auth.service';
import { PatientService } from '../../patients/patient.service';
import { AppointmentService } from '../appointment.service';

import { AppointmentList } from './appointment-list';

describe('AppointmentList', () => {
  let component: AppointmentList;
  let fixture: ComponentFixture<AppointmentList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppointmentList],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasRole: (role: string) => role === 'user' } },
        {
          provide: AppointmentService,
          useValue: {
            getAll: () =>
              of([
                {
                  id: 'own',
                  patientId: '7',
                  doctorId: 'doctor-1',
                  dateTime: '2026-12-29T10:00:00',
                  status: 'SCHEDULED',
                  reason: 'My consultation',
                },
                {
                  id: 'other',
                  patientId: '8',
                  doctorId: 'doctor-2',
                  dateTime: '2026-12-29T11:00:00',
                  status: 'SCHEDULED',
                  reason: 'Someone else consultation',
                },
              ]),
            changeStatus: () => throwError(() => new HttpErrorResponse({ status: 409 })),
          },
        },
        {
          provide: PatientService,
          useValue: {
            getMyProfile: () =>
              of({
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
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppointmentList);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('shows only appointments belonging to the signed-in patient', () => {
    expect(component).toBeTruthy();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('My appointments');
    expect(content).toContain('My consultation');
    expect(content).not.toContain('Someone else consultation');
  });

  it('clears a stale status conflict when the list is refreshed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const cancelButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((button) => button.textContent?.trim() === 'Cancel');
    cancelButton?.click();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'The status has already changed. Click Refresh.',
    );

    const refreshButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((button) => button.textContent?.trim() === 'Refresh');
    refreshButton?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'The status has already changed. Click Refresh.',
    );
  });
});
