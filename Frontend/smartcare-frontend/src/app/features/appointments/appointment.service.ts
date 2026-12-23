import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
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

  getAvailability(doctorId: string, date: string): Observable<Availability> {
    return this.http
      .get<Availability | { message: string }>(`${this.api}/appointments/availability`, {
        params: { doctorId, date },
      })
      .pipe(
        map((body) => {
          if (!('free' in body)) {
            throw new Error(body.message);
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

  delete(id: string): Observable<void> {
    return this.checkWrite(this.http.delete(`${this.api}/appointments/${id}`));
  }

  getDoctors(): Observable<Doctor[]> {
    return this.getList<Doctor>('/doctors');
  }

  getPatients(): Observable<Patient[]> {
    return this.http
      .get<{ content: Patient[] }>(`${this.api}/patients?size=100`)
      .pipe(map((page) => page.content));
  }

  // a change also gets the 200 fallback message when the service is down
  private checkWrite(request: Observable<unknown>): Observable<void> {
    return request.pipe(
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
      map((body) => {
        if (!Array.isArray(body)) {
          throw new Error(body.message);
        }
        return body;
      }),
    );
  }
}