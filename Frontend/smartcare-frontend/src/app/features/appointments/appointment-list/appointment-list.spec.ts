import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { AppointmentService } from '../appointment.service';
import { AppointmentList } from './appointment-list';

describe('AppointmentList', () => {
  let component: AppointmentList;
  let fixture: ComponentFixture<AppointmentList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppointmentList],
      providers: [
        { provide: AuthService, useValue: { hasRole: () => false } },
        {
          provide: AppointmentService,
          useValue: {
            getAll: () => of([]),
            getDoctors: () => of([]),
            getPatients: () => of([]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppointmentList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
