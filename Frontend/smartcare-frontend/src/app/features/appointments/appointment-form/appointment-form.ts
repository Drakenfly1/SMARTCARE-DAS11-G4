import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, combineLatest, forkJoin, map, of, startWith, switchMap, tap } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { PatientService } from '../../patients/patient.service';
import { Doctor, Patient } from '../appointment.models';
import { AppointmentService } from '../appointment.service';

@Component({
  selector: 'app-appointment-form',
  imports: [ReactiveFormsModule],
  templateUrl: './appointment-form.html',
  styleUrl: './appointment-form.css',
})
export class AppointmentForm implements OnInit {
  private readonly service = inject(AppointmentService);
  private readonly patientService = inject(PatientService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly isPatient =
    this.auth.hasRole('user') && !this.auth.hasRole('admin') && !this.auth.hasRole('doctor');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    patientId: ['', Validators.required],
    doctorId: ['', Validators.required],
    date: ['', Validators.required],
    time: ['', Validators.required],
    reason: ['', Validators.maxLength(200)],
  });

  // today as YYYY-MM-DD, in local time
  protected readonly today = new Date().toLocaleDateString('en-CA');

  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly patients = signal<Patient[]>([]);
  protected readonly slots = signal<string[] | null>(null);
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  constructor() {
    const { doctorId, date } = this.form.controls;

    // reload the free times every time the doctor or the date changes
    combineLatest([
      doctorId.valueChanges.pipe(startWith('')),
      date.valueChanges.pipe(startWith('')),
    ])
      .pipe(
        tap(() => {
          this.form.controls.time.setValue('');
          this.slots.set(null);
          this.error.set('');
        }),
        switchMap(([doctor, day]) => {
          if (!doctor || !day) {
            return of(null);
          }
          return this.service.getAvailability(doctor, day).pipe(
            catchError((error: Error) => {
              this.error.set(this.describe(error));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((availability) => this.slots.set(availability?.free ?? null));
  }

  ngOnInit(): void {
    forkJoin({
      doctors: this.service.getDoctors(),
      patients: this.isPatient
        ? this.patientService.getMyProfile().pipe(map((profile) => [profile]))
        : this.service.getPatients(),
    }).subscribe({
      next: ({ doctors, patients }) => {
        this.doctors.set(doctors);
        this.patients.set(patients);
        if (this.isPatient && patients[0]) {
          this.form.controls.patientId.setValue(String(patients[0].id));
        }
      },
      error: (error: Error) => this.error.set(this.describe(error)),
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      return;
    }
    const { patientId, doctorId, date, time, reason } = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');

    this.service
      .create({ patientId, doctorId, dateTime: `${date}T${time}:00`, reason: reason.trim() })
      .subscribe({
        next: () => this.router.navigateByUrl('/appointments'),
        error: (error: Error) => {
          this.saving.set(false);
          this.error.set(this.describe(error));
        },
      });
  }

  private describe(error: Error): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error.message;
    }
    switch (error.status) {
      case 0:
        return 'The gateway cannot be reached.';
      case 400:
        return 'Check the date and time: they must be in the future.';
      case 403:
        return 'You are not allowed to do this.';
      case 404:
        return 'The patient or the doctor was not found.';
      case 409:
        return 'This time slot has just been taken. Choose another one.';
      default:
        return `Request failed (error ${error.status}).`;
    }
  }
}