import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Patient } from '../patient.models';
import { PatientService } from '../patient.service';
import { describePatientError } from '../patient-errors';

@Component({
  selector: 'app-patient-list',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './patient-list.html',
  styleUrl: './patient-list.css',
})
export class PatientList implements OnInit {
  private readonly service = inject(PatientService);

  protected readonly patients = signal<Patient[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly totalElements = signal(0);
  protected name = '';
  protected nationalId = '';

  ngOnInit(): void {
    this.load();
  }

  protected search(): void {
    this.page.set(0);
    this.load();
  }

  protected clearSearch(): void {
    this.name = '';
    this.nationalId = '';
    this.search();
  }

  protected load(page = this.page()): void {
    this.loading.set(true);
    this.error.set('');
    this.service.getPatients(page, 10, this.name, this.nationalId).subscribe({
      next: (result) => {
        this.patients.set(result.content);
        this.page.set(result.number);
        this.totalPages.set(result.totalPages);
        this.totalElements.set(result.totalElements);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.error.set(describePatientError(error));
        this.loading.set(false);
      },
    });
  }

  protected remove(patient: Patient): void {
    if (!window.confirm(`Delete ${patient.firstName} ${patient.lastName}?`)) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.service.delete(patient.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.load(this.page());
      },
      error: (error: Error) => {
        this.error.set(this.formatError(error));
        this.busy.set(false);
      },
    });
  }

  protected changePage(page: number): void {
    if (page >= 0 && page < this.totalPages()) {
      this.load(page);
    }
  }

  protected formatError(error: Error): string {
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return 'This patient cannot be deleted while referenced by an appointment.';
    }
    return describePatientError(error);
  }
}
