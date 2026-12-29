import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import { config } from '../../config';
import { Page, Patient, PatientNotification, PatientRequest } from './patient.models';

@Injectable({ providedIn: 'root' })
export class PatientService {
  private readonly http = inject(HttpClient);
  private readonly api = `${config.apiUrl}/api/patients`;
  private myProfileRequest?: Observable<Patient>;

  getPatients(page = 0, size = 10, name = '', nationalId = ''): Observable<Page<Patient>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (name.trim()) {
      params = params.set('name', name.trim());
    }
    if (nationalId.trim()) {
      params = params.set('nationalId', nationalId.trim());
    }
    return this.http
      .get<Page<Patient> | GatewayUnavailable>(`${this.api}/search`, { params })
      .pipe(map((response) => this.assertAvailable(response)));
  }

  getById(id: number): Observable<Patient> {
    return this.http
      .get<Patient | GatewayUnavailable>(`${this.api}/${id}`)
      .pipe(map((response) => this.assertAvailable(response)));
  }

  getMyProfile(): Observable<Patient> {
    if (!this.myProfileRequest) {
      this.myProfileRequest = this.http
        .get<Patient | GatewayUnavailable>(`${this.api}/me`)
        .pipe(
          map((response) => this.assertAvailable(response)),
          catchError((error: unknown) => {
            this.myProfileRequest = undefined;
            return throwError(() => error);
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.myProfileRequest;
  }

  updateMyProfile(patient: PatientRequest): Observable<Patient> {
    return this.http
      .put<Patient | GatewayUnavailable>(`${this.api}/me`, patient)
      .pipe(
        map((response) => this.assertAvailable(response)),
        tap(() => (this.myProfileRequest = undefined)),
      );
  }

  create(patient: PatientRequest): Observable<Patient> {
    return this.http
      .post<Patient | GatewayUnavailable>(this.api, patient)
      .pipe(map((response) => this.assertAvailable(response)));
  }

  update(id: number, patient: PatientRequest): Observable<Patient> {
    return this.http
      .put<Patient | GatewayUnavailable>(`${this.api}/${id}`, patient)
      .pipe(map((response) => this.assertAvailable(response)));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void | GatewayUnavailable>(`${this.api}/${id}`).pipe(
      map((response) => {
        if (response && typeof response === 'object' && 'degraded' in response && response.degraded) {
          throw new Error(response.message ?? 'Patient service is temporarily unavailable.');
        }
      }),
    );
  }

  getNotifications(id: number, page = 0, size = 10): Observable<Page<PatientNotification>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http
      .get<Page<PatientNotification> | GatewayUnavailable>(`${this.api}/${id}/notifications`, {
        params,
      })
      .pipe(map((response) => this.assertAvailable(response)));
  }

  private assertAvailable<T>(response: T | GatewayUnavailable): T {
    if (response && typeof response === 'object' && 'degraded' in response && response.degraded) {
      throw new Error(response.message ?? 'Patient service is temporarily unavailable.');
    }
    return response as T;
  }
}

interface GatewayUnavailable {
  degraded: true;
  message: string;
}
