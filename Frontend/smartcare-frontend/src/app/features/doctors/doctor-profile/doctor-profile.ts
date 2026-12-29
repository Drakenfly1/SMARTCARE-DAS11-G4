import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Doctor } from '../../appointments/appointment.models';
import { DoctorProfileService } from '../doctor-profile.service';

@Component({
  selector: 'app-doctor-profile',
  imports: [ReactiveFormsModule],
  templateUrl: './doctor-profile.html',
  styleUrl: './doctor-profile.css',
})
export class DoctorProfile implements OnInit {
  private readonly service = inject(DoctorProfileService);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    specialty: ['', [Validators.required, Validators.maxLength(100)]],
  });
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);
  protected readonly email = signal('');

  ngOnInit(): void {
    this.service.getMine().subscribe({
      next: (doctor) => {
        this.email.set(doctor.email);
        this.form.patchValue({
          firstName: doctor.firstName,
          lastName: doctor.lastName,
          specialty: doctor.specialty,
        });
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.error.set(this.describe(error));
        this.loading.set(false);
      },
    });
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const changes = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');
    this.saved.set(false);
    this.service.updateMine(changes).subscribe({
      next: (doctor) => {
        this.email.set(doctor.email);
        this.saved.set(true);
        this.saving.set(false);
      },
      error: (error: Error) => {
        this.error.set(this.describe(error));
        this.saving.set(false);
      },
    });
  }

  private describe(error: Error): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error.message;
    }
    if (error.status === 0) {
      return 'The API gateway cannot be reached.';
    }
    if (error.status === 401 || error.status === 403) {
      return 'Your account needs the doctor role. Sign out and sign in again after the role is assigned.';
    }
    if (error.status === 400) {
      return 'Your Keycloak account must have an email address.';
    }
    return `The profile request failed (error ${error.status}).`;
  }
}
