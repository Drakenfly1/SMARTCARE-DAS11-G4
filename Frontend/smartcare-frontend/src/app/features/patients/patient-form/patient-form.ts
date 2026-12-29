import { Component, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule, Validators, FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Patient, PatientRequest } from '../patient.models';
import { PatientService } from '../patient.service';
import { describePatientError } from '../patient-errors';

@Component({
  selector: 'app-patient-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './patient-form.html',
  styleUrl: './patient-form.css',
})
export class PatientForm implements OnInit {
  private readonly service = inject(PatientService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    birthDate: ['', Validators.required],
    gender: this.formBuilder.nonNullable.control<PatientRequest['gender'] | ''>(
      '',
      Validators.required,
    ),
    phone: ['', Validators.maxLength(30)],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    address: ['', Validators.maxLength(500)],
    nationalId: ['', [Validators.required, Validators.maxLength(50)]],
    insuranceProvider: ['', Validators.maxLength(150)],
    insurancePolicyNumber: ['', Validators.maxLength(100)],
  });
  protected readonly patientId = signal<number | null>(null);
  protected readonly myProfile = signal(false);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly today = new Date().toLocaleDateString('en-CA');

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    if (id === 'me') {
      this.myProfile.set(true);
      this.loading.set(true);
      this.service.getMyProfile().subscribe({
        next: (patient) => {
          this.patientId.set(patient.id);
          this.form.patchValue(this.formValue(patient));
          this.loading.set(false);
        },
        error: (error: Error) => {
          this.error.set(describePatientError(error));
          this.loading.set(false);
        },
      });
      return;
    }
    const patientId = Number(id);
    if (!Number.isSafeInteger(patientId) || patientId < 1) {
      this.error.set('Invalid patient ID.');
      return;
    }
    this.patientId.set(patientId);
    this.loading.set(true);
    this.service.getById(patientId).subscribe({
      next: (patient) => {
        this.form.patchValue(this.formValue(patient));
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.error.set(describePatientError(error));
        this.loading.set(false);
      },
    });
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const request = this.toRequest();
    const id = this.patientId();
    this.saving.set(true);
    this.error.set('');
    const operation = this.myProfile()
      ? this.service.updateMyProfile(request)
      : id
        ? this.service.update(id, request)
        : this.service.create(request);
    operation.subscribe({
      next: () => this.router.navigateByUrl('/patients'),
      error: (error: Error) => {
        this.error.set(describePatientError(error));
        this.saving.set(false);
      },
    });
  }

  private formValue(patient: Patient) {
    return {
      firstName: patient.firstName ?? '',
      lastName: patient.lastName ?? '',
      birthDate: patient.birthDate ?? '',
      gender: patient.gender ?? ('' as const),
      phone: patient.phone ?? '',
      email: patient.email ?? '',
      address: patient.address ?? '',
      nationalId: patient.nationalId ?? '',
      insuranceProvider: patient.insuranceProvider ?? '',
      insurancePolicyNumber: patient.insurancePolicyNumber ?? '',
    };
  }

  private toRequest(): PatientRequest {
    const value = this.form.getRawValue();
    const gender = value.gender;
    if (gender !== 'MALE' && gender !== 'FEMALE') {
      throw new Error('Select a gender.');
    }
    return {
      ...value,
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      gender,
      phone: value.phone.trim() || null,
      email: value.email.trim() || null,
      address: value.address.trim() || null,
      nationalId: value.nationalId.trim(),
      insuranceProvider: value.insuranceProvider.trim() || null,
      insurancePolicyNumber: value.insurancePolicyNumber.trim() || null,
    };
  }
}
