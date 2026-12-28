import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Appointment, Doctor, Patient, StatusAction } from '../appointment.models';
import { AppointmentService } from '../appointment.service';

@Component({
  selector: 'app-appointment-list',
  imports: [DatePipe, RouterLink],
  templateUrl: './appointment-list.html',
  styleUrl: './appointment-list.css',
})
export class AppointmentList implements OnInit {
  private readonly service = inject(AppointmentService);
  private readonly auth = inject(AuthService);

  protected readonly appointments = signal<Appointment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actionError = signal('');
  protected readonly busy = signal(false);

  private readonly doctorNames = signal(new Map<string, string>());
  private readonly patientNames = signal(new Map<string, string>());

  // a doctor sees only his own appointments
  protected readonly onlyMine = this.auth.hasRole('doctor') && !this.auth.hasRole('admin');

  protected readonly isAdmin = this.auth.hasRole('admin');
  private readonly isDoctor = this.auth.hasRole('doctor');

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      appointments: this.onlyMine ? this.service.getMine() : this.service.getAll(),
      // if names cannot be loaded, the list still shows the ids
      doctors: this.service.getDoctors().pipe(catchError(() => of<Doctor[]>([]))),
      patients: this.service.getPatients().pipe(catchError(() => of<Patient[]>([]))),
    }).subscribe({
      next: ({ appointments, doctors, patients }) => {
        this.doctorNames.set(
          new Map(doctors.map((d) => [d.id, `Dr ${d.firstName} ${d.lastName}`])),
        );
        this.patientNames.set(
          new Map(patients.map((p) => [String(p.id), `${p.firstName} ${p.lastName}`])),
        );
        this.appointments.set(appointments);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.error.set(this.describe(error));
        this.loading.set(false);
      },
    });
  }

  // same rules as the backend, which checks them again
  protected canConfirm(appointment: Appointment): boolean {
    return (this.isAdmin || this.isDoctor) && appointment.status === 'SCHEDULED';
  }

  protected canComplete(appointment: Appointment): boolean {
    return (this.isAdmin || this.isDoctor) && appointment.status === 'CONFIRMED';
  }

  protected canCancel(appointment: Appointment): boolean {
    return appointment.status === 'SCHEDULED' || appointment.status === 'CONFIRMED';
  }

  protected change(appointment: Appointment, action: StatusAction): void {
    if (action === 'cancel' && !window.confirm('Cancel this appointment?')) {
      return;
    }
    this.run(this.service.changeStatus(appointment.id, action));
  }

  protected remove(appointment: Appointment): void {
    if (window.confirm('Delete this appointment for good?')) {
      this.run(this.service.delete(appointment.id));
    }
  }

  private run(request: Observable<void>): void {
    this.busy.set(true);
    this.actionError.set('');
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.load();
      },
      error: (error: Error) => {
        this.busy.set(false);
        this.actionError.set(this.describe(error));
      },
    });
  }

  protected doctorName(id: string): string {
    return this.doctorNames().get(id) ?? id;
  }

  protected patientName(id: string): string {
    return this.patientNames().get(id) ?? `Patient ${id}`;
  }

  private describe(error: Error): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error.message;
    }
    if (error.status === 0) {
      return 'The gateway cannot be reached.';
    }
    if (error.status === 403) {
      return 'You are not allowed to do this.';
    }
    if (error.status === 409) {
      return 'The status has already changed. Click Refresh.';
    }
    if (error.status === 404 && this.onlyMine) {
      return 'No doctor profile has the email of this account.';
    }
    return `Request failed (error ${error.status}).`;
  }
}