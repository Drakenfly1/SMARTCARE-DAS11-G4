import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { config } from '../../config';

interface Item {
  medicationId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantity: number;
}

interface Prescription {
  id: string;
  reference: string;
  patientId: string;
  status: 'DRAFT' | 'ISSUED' | 'CANCELLED' | 'DISPENSED' | 'EXPIRED';
  createdAt: string;
  validUntil: string | null;
  items: Item[];
}

interface Patient {
  id: number;
  firstName: string;
  lastName: string;
}

const emptyItem = (): Item => ({
  medicationId: '',
  medicationName: '',
  dosage: '',
  frequency: '',
  durationDays: 5,
  quantity: 1,
});

@Component({
  selector: 'app-prescriptions',
  imports: [DatePipe, FormsModule],
  templateUrl: './prescriptions.html',
  styleUrl: './prescriptions.css',
})
export class Prescriptions implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = `${config.apiUrl}/api`;

  // same roles as the backend, which checks them again
  protected readonly canWrite = ['admin', 'doctor', 'pharmacien'].some((role) => this.auth.hasRole(role));

  protected readonly prescriptions = signal<Prescription[]>([]);
  protected readonly patients = signal<Patient[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly showForm = signal(false);
  protected readonly error = signal('');

  protected patientId = '';
  protected notes = '';
  protected item = emptyItem();

  ngOnInit(): void {
    this.load();
    this.http.get<{ content: Patient[] }>(`${this.api}/patients?size=100`).subscribe({
      next: (page) => this.patients.set(page.content),
      error: (error: HttpErrorResponse) => this.fail(error),
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.http.get<{ content: Prescription[] }>(`${this.api}/prescriptions?size=100`).subscribe({
      next: (page) => {
        this.prescriptions.set(page.content);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.fail(error);
      },
    });
  }

  protected create(): void {
    const body = { patientId: this.patientId, notes: this.notes, items: [this.item] };
    this.run(this.http.post(`${this.api}/prescriptions`, body), () => {
      this.showForm.set(false);
      this.patientId = '';
      this.notes = '';
      this.item = emptyItem();
    });
  }

  protected issue(p: Prescription): void {
    this.run(this.http.post(`${this.api}/prescriptions/${p.id}/issue`, null));
  }

  protected cancel(p: Prescription): void {
    if (window.confirm(`Cancel ${p.reference}?`)) {
      this.run(this.http.post(`${this.api}/prescriptions/${p.id}/cancel`, null));
    }
  }

  protected remove(p: Prescription): void {
    if (window.confirm(`Delete ${p.reference} for good?`)) {
      this.run(this.http.delete(`${this.api}/prescriptions/${p.id}`));
    }
  }

  protected patientName(id: string): string {
    const patient = this.patients().find((p) => String(p.id) === id);
    return patient ? `${patient.firstName} ${patient.lastName}` : `Patient ${id}`;
  }

  private run(request: Observable<unknown>, done?: () => void): void {
    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: () => {
        this.busy.set(false);
        done?.();
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        this.fail(error);
      },
    });
  }

  private fail(error: HttpErrorResponse): void {
    // the service answers { status, message, timestamp }
    this.error.set(
      error.status === 0
        ? 'The gateway cannot be reached.'
        : (error.error?.message ?? `Request failed (error ${error.status}).`),
    );
  }
}
