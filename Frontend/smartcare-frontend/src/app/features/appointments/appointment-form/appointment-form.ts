import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../auth/auth.service';
import { Icon } from '../../../shared/icon';
import { errorText, localDate } from '../../../shared/api.service';
import { Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, of, startWith, switchMap, tap } from 'rxjs';
import { Doctor } from '../appointment.models';
import { PatientPicker } from '../../patients/patient-picker';
import { patientComplete, PatientProfile } from '../../patients/patient.api';
import { AppointmentService } from '../appointment.service';

@Component({
  selector: 'app-appointment-form',
  imports: [ReactiveFormsModule, RouterLink, Icon, PatientPicker],
  templateUrl: './appointment-form.html',
  styleUrl: './appointment-form.css',
})
export class AppointmentForm implements OnInit {
  private readonly service = inject(AppointmentService);
  private readonly router = inject(Router);
  readonly auth=inject(AuthService);
  readonly patientError=signal('');
  readonly profile=signal<PatientProfile|null>(null);
  readonly selfReady=signal(false);
  readonly doctorError=signal('');
  readonly busySlots=signal<string[]>([]);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    patientId: ['', Validators.required],
    doctorId: ['', Validators.required],
    date: ['', Validators.required],
    time: ['', Validators.required],
    reason: ['', Validators.maxLength(200)],
  });

  // today as YYYY-MM-DD, in local time
  protected readonly today = localDate();

  protected readonly doctors = signal<Doctor[]>([]);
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
          this.busySlots.set([]);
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
      .subscribe((availability) => {this.slots.set(availability?.free ?? null);this.busySlots.set(availability?.busy??[]);});
  }

  ngOnInit(): void { this.loadOptions(); }
  loadOptions(){
    this.doctorError.set('');this.patientError.set('');
    this.service.getDoctors().subscribe({next:d=>this.doctors.set(d),error:(e:Error)=>this.doctorError.set(this.describe(e))});
    if(this.auth.isPatient){this.selfReady.set(false);this.form.controls.patientId.setValue('');this.service.getMyProfile().subscribe({next:p=>{this.profile.set(p);if(patientComplete(p)){this.form.controls.patientId.setValue(String(p.id));this.selfReady.set(true);}else this.patientError.set('Complétez votre profil avant de réserver.');},error:(e:Error)=>this.patientError.set(this.describe(e))});}

  }

  protected save(): void {
    if (!this.auth.canBook || (this.auth.isPatient&&!this.selfReady()) || this.form.invalid || this.saving() || !this.slots()?.includes(this.form.controls.time.value)) {
      return;
    }
    const { patientId, doctorId, date, time, reason } = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');

    const payload={doctorId,dateTime:`${date}T${time}:00`,reason:reason.trim()};
    const request=this.auth.isPatient?this.service.createForMe(payload):this.service.create({...payload,patientId});
    request
      .subscribe({
        next: () => this.router.navigateByUrl('/appointments'),
        error: (error: Error) => {
          this.saving.set(false);
          this.error.set(errorText(error,true));
        },
      });
  }

  private describe(error: Error): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error.message;
    }
    switch (error.status) {
      case 0:
        return 'Le Gateway ne répond pas.';
      case 400:
        return 'Vérifiez la date et l’heure : elles doivent être futures.';
      case 403:
        return 'Action non autorisée.';
      case 404:
        return 'Patient ou médecin introuvable.';
      case 409:
        return 'Le créneau a été pris. Choisissez un autre horaire.';
      default:
        return `Requête échouée (erreur ${error.status}).`;
    }
  }
}