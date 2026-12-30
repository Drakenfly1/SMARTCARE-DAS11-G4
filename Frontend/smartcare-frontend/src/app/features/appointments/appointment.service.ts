import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { normalizePage } from '../../shared/api.service';
import { PatientProfile } from '../patients/patient.api';
import { config } from '../../config';
import {
  Appointment,
  Availability,
  Doctor,
  NewAppointment,
  Patient,
  StatusAction,
} from './appointment.models';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private readonly http = inject(HttpClient);
  private readonly api = `${config.apiUrl}/api`;

  getAll(): Observable<Appointment[]> {
    return this.getList<Appointment>('/appointments');
  }

  getMine(): Observable<Appointment[]> {
    return this.getList<Appointment>('/appointments/my');
  }

  getPatientMine(): Observable<Appointment[]> {
    return this.getList<Appointment>('/appointments/me');
  }

  getMyProfile(): Observable<PatientProfile> {
    return this.http.get<PatientProfile>(`${this.api}/patients/me`).pipe(timeout(18000),map(p=>{
      if(!p||!Number.isSafeInteger(p.id)||p.id<=0)throw Error('Profil patient invalide.');
      return p;
    }));
  }

  createForMe(appointment: Omit<NewAppointment,'patientId'>): Observable<void> {
    return this.checkWrite(this.http.post(`${this.api}/appointments/me`, appointment));
  }

  getAvailability(doctorId: string, date: string): Observable<Availability> {
    return this.http
      .get<Availability | { message: string }>(`${this.api}/appointments/availability`, {
        params: { doctorId, date },
      })
      .pipe(
        timeout(18000),
        map((body) => {
          if (!body || !('free' in body) || !Array.isArray(body.free) || !Array.isArray(body.busy)) {
            throw new Error('Service indisponible ou réponse invalide.');
          }
          return body;
        }),
      );
  }

  create(appointment: NewAppointment): Observable<void> {
    return this.checkWrite(this.http.post(`${this.api}/appointments`, appointment));
  }

  changeStatus(id: string, action: StatusAction): Observable<void> {
    return this.checkWrite(this.http.patch(`${this.api}/appointments/${id}/${action}`, null));
  }

  update(id: string, changes: {dateTime:string; reason:string}): Observable<void> {
    return this.checkWrite(this.http.put(`${this.api}/appointments/${encodeURIComponent(id)}`, changes));
  }

  delete(id: string): Observable<void> {
    return this.checkWrite(this.http.delete(`${this.api}/appointments/${id}`));
  }

  getDoctors(): Observable<Doctor[]> {
    return this.getList<Doctor>('/doctors');
  }

  getPatients(): Observable<Patient[]> {
    return this.http
      .get<{ content: Patient[] }>(`${this.api}/patients?size=100`)
      .pipe(timeout(18000),map((page) => normalizePage<Patient>(page).content));
  }

  // a change also gets the 200 fallback message when the service is down
  private checkWrite(request: Observable<unknown>): Observable<void> {
    return request.pipe(
      timeout(18000),
      map((body) => {
        const fallback = body as { degraded?: boolean; message?: string } | null;
        if (fallback?.degraded) {
          throw new Error(fallback.message);
        }
      }),
    );
  }

  // when the service is down, the gateway answers 200 with a message instead of a list
  private getList<T>(path: string): Observable<T[]> {
    return this.http.get<T[] | { message: string }>(`${this.api}${path}`).pipe(
      timeout(18000),
      map((body) => {
        if (!Array.isArray(body)) {
          throw new Error('Service indisponible ou réponse invalide.');
        }
        return body;
      }),
    );
  }
}