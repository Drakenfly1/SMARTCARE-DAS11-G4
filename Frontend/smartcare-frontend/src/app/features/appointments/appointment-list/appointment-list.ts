import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Observable, firstValueFrom, catchError, forkJoin, of, switchMap, map } from 'rxjs';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icon } from '../../../shared/icon';
import { errorText, localDate, statusLabel } from '../../../shared/api.service';
import { AuthService } from '../../../auth/auth.service';
import { Appointment, Doctor, Patient, StatusAction } from '../appointment.models';
import { AppointmentService } from '../appointment.service';
import { PatientProfile } from '../../patients/patient.api';

@Component({
  selector: 'app-appointment-list',
  imports: [DatePipe, RouterLink, FormsModule, Icon],
  templateUrl: './appointment-list.html',
  styleUrl: './appointment-list.css',
})
export class AppointmentList implements OnInit {
  private readonly service = inject(AppointmentService);
  readonly auth = inject(AuthService);

  protected readonly appointments = signal<Appointment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actionError = signal('');
  protected readonly busy = signal(false);

  private readonly doctorNames = signal(new Map<string, string>());
  private readonly patientNames = signal(new Map<string, string>());

  // a doctor sees only his own appointments
  readonly statusLabel = statusLabel;
  readonly query = signal('');
  readonly filter = signal('');
  readonly today = localDate();
  readonly filtered = computed(()=>this.appointments().filter(a=>(!this.filter()||a.status===this.filter())&&[this.patientName(a.patientId),this.doctorName(a.doctorId),a.reason,a.dateTime].join(' ').toLowerCase().includes(this.query().toLowerCase())));
  readonly counts = computed(()=>({today:this.appointments().filter(a=>a.dateTime.startsWith(this.today)).length,confirmed:this.appointments().filter(a=>a.status==='CONFIRMED').length,done:this.appointments().filter(a=>a.status==='DONE').length}));
  protected readonly onlyMine = this.auth.hasRole('doctor') && !this.auth.hasRole('admin');

  protected readonly isPatient = this.auth.isPatient===true;

  protected readonly isAdmin = this.auth.hasRole('admin');
  private readonly isDoctor = this.auth.hasRole('doctor');

  ngOnInit(): void {
    if(this.isAdmin||this.isDoctor||this.isPatient)this.load();else this.loading.set(false);
  }

  protected load(): void {
    if(!this.isAdmin&&!this.isDoctor&&!this.isPatient)return;
    this.loading.set(true);
    this.error.set('');

    const self = this.isPatient;
    const profile: Observable<PatientProfile|null> = self ? this.service.getMyProfile() : of(null);
    profile.pipe(switchMap(p=>forkJoin({
      appointments: self ? this.service.getPatientMine().pipe(map(rows=>rows.filter(a=>String(a.patientId)===String(p?.id)))) : this.onlyMine ? this.service.getMine() : this.service.getAll(),
      // if names cannot be loaded, the list still shows the ids
      doctors: this.service.getDoctors().pipe(catchError(() => of<Doctor[]>([]))),
      patients: self&&p ? of<Patient[]>([{id:p.id,firstName:p.firstName??'',lastName:p.lastName??''}]) : this.service.getPatients().pipe(catchError(() => of<Patient[]>([]))),
    }))).subscribe({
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
    return (this.isAdmin||this.isDoctor||this.isPatient) && (appointment.status === 'SCHEDULED' || appointment.status === 'CONFIRMED');
  }

  protected change(appointment: Appointment, action: StatusAction): void {
    if(this.busy() || (action==='cancel'&&!this.canCancel(appointment)) || (action==='confirm'&&!this.canConfirm(appointment)) || (action==='complete'&&!this.canComplete(appointment)))return;
    if (action === 'cancel' && !window.confirm('Annuler ce rendez-vous ?')) {
      return;
    }
    this.run(this.service.changeStatus(appointment.id, action));
  }

  protected remove(appointment: Appointment): void {
    if (this.isAdmin&&!this.busy()&&window.confirm('Supprimer définitivement ce rendez-vous ?')) {
      this.run(this.service.delete(appointment.id));
    }
  }

  readonly editId = signal<string|null>(null);
  edit = {dateTime:'',reason:''};
  openEdit(a:Appointment){if(!this.isAdmin&&!this.isDoctor)return;this.edit={dateTime:a.dateTime.slice(0,16),reason:a.reason??''};this.editId.set(a.id);}
  async saveEdit(){const id=this.editId();if(!id||this.busy()||!this.edit.dateTime||(!this.isAdmin&&!this.isDoctor))return;this.busy.set(true);this.actionError.set('');try{await firstValueFrom(this.service.update(id,{dateTime:this.edit.dateTime.length===16?this.edit.dateTime+':00':this.edit.dateTime,reason:this.edit.reason}));this.editId.set(null);this.load();}catch(e){this.actionError.set(errorText(e,true));}finally{this.busy.set(false);}}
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
        this.actionError.set(errorText(error,true));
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
      return 'Le Gateway ne répond pas.';
    }
    if (error.status === 403) {
      return 'Action non autorisée.';
    }
    if (error.status === 409) {
      return 'Le statut a changé. Actualisez.';
    }
    if (error.status === 404 && this.onlyMine) {
      return 'Aucun profil médecin associé à l’e-mail de ce compte.';
    }
    return `Requête échouée (erreur ${error.status}).`;
  }
}