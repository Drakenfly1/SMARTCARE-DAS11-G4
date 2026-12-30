import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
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
    if (error.status === 401) return 'Session expirée ou jeton refusé.';
    if (error.status === 403) return 'Vous ne disposez pas du rôle requis.';
    if (error.status === 409)
      return 'Conflit : référence en double, stock existant ou quantité insuffisante.';
    if (error.status === 404) return 'Enregistrement introuvable.';
    if (error.status === 400) return 'Données invalides. Vérifiez les champs et quantités.';
    if (error.status === 0 || error.status >= 500) {
      return write
        ? 'Résultat non confirmé. Actualisez avant de réessayer.'
        : 'MS4 indisponible. Vérifiez le Gateway et le backend.';
    }
  }
  return write?'Résultat non confirmé. Actualisez avant de réessayer.':error instanceof Error ? error.message : 'Erreur inattendue.';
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
  settings() {
    return this.http.get<{notificationPrefix:string}>(this.api+'/stocks/settings').pipe(timeout(18000),map(body=>{
      if(!body||typeof body.notificationPrefix!=='string')throw new Error('Configuration MS4 indisponible.');
      return body;
    }));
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
      timeout(18000),
      map((body) => {
        if (!Array.isArray(body)) throw new Error('MS4 n’a pas retourné de liste valide.');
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
      timeout(18000),
      map((body) => {
        if (!body || typeof body !== 'object' || 'degraded' in body) {
          throw new Error('Opération non confirmée. Actualisez avant de réessayer.');
        }
        return body;
      }),
    );
  }

  private remove(path: string, id: string): Observable<void> {
    return this.http.delete<unknown>(this.api + '/' + path + '/' + encodeURIComponent(id)).pipe(
      timeout(18000),
      map((body) => {
        if (body && typeof body === 'object' && 'degraded' in body) {
          throw new Error('Suppression non confirmée. Actualisez avant de réessayer.');
        }
      }),
    );
  }
}
