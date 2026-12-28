import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { config } from '../../config';
import {
  Category,
  CategoryInput,
  Medication,
  MedicationInput,
  MovementInput,
  Stock,
  StockInput,
  StockMovement,
} from './pharmacy.models';

export function pharmacyError(error: unknown, write = false): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) return 'Your session expired. Log in again.';
    if (error.status === 403) return 'You do not have permission for this operation.';
    if (error.status === 409)
      return 'Conflict: duplicate reference, existing stock or insufficient quantity.';
    if (error.status === 404) return 'The requested record no longer exists.';
    if (error.status === 400) return 'Invalid data. Check the required fields and quantities.';
    if (error.status === 0 || error.status >= 500) {
      return write
        ? 'The operation could not be confirmed. Refresh the data before retrying.'
        : 'Pharmacy Service is unavailable. Check the gateway and backend, then retry.';
    }
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

@Injectable({ providedIn: 'root' })
export class PharmacyService {
  private readonly http = inject(HttpClient);
  private readonly api = config.apiUrl + '/api';

  medications() {
    return this.list<Medication>('medications');
  }
  categories() {
    return this.list<Category>('categories');
  }
  stocks() {
    return this.list<Stock>('stocks');
  }
  alerts() {
    return this.list<Stock>('stocks/alerts');
  }
  movements() {
    return this.list<StockMovement>('stock-movements');
  }

  saveMedication(input: MedicationInput, id: string | null) {
    return this.write<Medication>('medications', input, id);
  }
  deleteMedication(id: string) {
    return this.remove('medications', id);
  }
  saveCategory(input: CategoryInput, id: string | null) {
    return this.write<Category>('categories', input, id);
  }
  deleteCategory(id: string) {
    return this.remove('categories', id);
  }
  createStock(input: StockInput) {
    return this.write<Stock>('stocks', input, null);
  }
  moveStock(id: string, action: 'entry' | 'exit', input: MovementInput) {
    return this.write<Stock>('stocks/' + encodeURIComponent(id) + '/' + action, input, null);
  }

  private list<T>(path: string): Observable<T[]> {
    return this.http.get<T[]>(this.api + '/' + path).pipe(
      map((body) => {
        if (!Array.isArray(body)) throw new Error('Pharmacy Service did not return a list.');
        return body;
      }),
    );
  }

  private write<T>(path: string, input: unknown, id: string | null): Observable<T> {
    const url = this.api + '/' + path;
    const response = id
      ? this.http.put<T>(url + '/' + encodeURIComponent(id), input)
      : this.http.post<T>(url, input);
    return response.pipe(
      map((body) => {
        if (!body || typeof body !== 'object' || 'degraded' in body) {
          throw new Error('The operation could not be confirmed. Refresh before retrying.');
        }
        return body;
      }),
    );
  }

  private remove(path: string, id: string): Observable<void> {
    return this.http.delete<unknown>(this.api + '/' + path + '/' + encodeURIComponent(id)).pipe(
      map((body) => {
        if (body && typeof body === 'object' && 'degraded' in body) {
          throw new Error('Deletion could not be confirmed. Refresh before retrying.');
        }
      }),
    );
  }
}
