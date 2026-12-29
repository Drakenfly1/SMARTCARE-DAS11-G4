import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { config } from '../../config';
import { Doctor } from '../appointments/appointment.models';

@Injectable({ providedIn: 'root' })
export class DoctorProfileService {
  private readonly http = inject(HttpClient);
  private readonly api = `${config.apiUrl}/api/doctors`;

  getMine(): Observable<Doctor> {
    return this.http.get<Doctor>(`${this.api}/me`);
  }

  updateMine(changes: Pick<Doctor, 'firstName' | 'lastName' | 'specialty'>): Observable<Doctor> {
    return this.http.put<Doctor>(`${this.api}/me`, changes);
  }
}
