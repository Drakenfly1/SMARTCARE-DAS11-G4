import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { describePatientError } from '../patient-errors';
import { Page, Patient, PatientNotification } from '../patient.models';
import { PatientService } from '../patient.service';

@Component({
  selector: 'app-patient-notifications',
  imports: [DatePipe, RouterLink],
  templateUrl: './patient-notifications.html',
  styleUrl: './patient-notifications.css',
})
export class PatientNotifications implements OnInit {
  private readonly service = inject(PatientService);
  private readonly route = inject(ActivatedRoute);

  protected readonly patient = signal<Patient | null>(null);
  protected readonly notifications = signal<PatientNotification[]>([]);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  private patientId = 0;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      this.error.set('Invalid patient ID.');
      this.loading.set(false);
      return;
    }
    this.patientId = id;
    this.load();
  }

  protected load(page = this.page()): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      patient: this.service.getById(this.patientId),
      notifications: this.service.getNotifications(this.patientId, page),
    }).subscribe({
      next: ({ patient, notifications }) => {
        this.patient.set(patient);
        this.showNotifications(notifications);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.error.set(describePatientError(error));
        this.loading.set(false);
      },
    });
  }

  protected changePage(page: number): void {
    if (page >= 0 && page < this.totalPages()) {
      this.load(page);
    }
  }

  private showNotifications(result: Page<PatientNotification>): void {
    this.notifications.set(result.content);
    this.page.set(result.number);
    this.totalPages.set(result.totalPages);
  }
}
