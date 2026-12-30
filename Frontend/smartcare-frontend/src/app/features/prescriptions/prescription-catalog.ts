import { Injectable, inject } from '@angular/core';
import { Api, localDate } from '../../shared/api.service';
export interface PrescriptionMedication {
  id:string; name:string; reference:string; dosage:string|null; unit:string|null;
  availableQuantity:number|null; expirationDate:string|null;
}
export const normalizeSearch=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function filterMedications(all:PrescriptionMedication[],query:string){
  const terms=normalizeSearch(query).split(/\s+/).filter(Boolean);
  return all.filter(m=>terms.every(term=>normalizeSearch([m.name,m.reference,m.dosage,m.unit].filter(Boolean).join(' ')).includes(term)));
}
export const expiredMedication=(m:PrescriptionMedication)=>!!m.expirationDate && m.expirationDate<localDate();
export function catalogMedication(value:unknown):value is PrescriptionMedication {
  if(!value||typeof value!=='object')return false;
  const m=value as Record<string,unknown>;
  return typeof m['id']==='string'&&!!m['id'].trim()&&typeof m['name']==='string'&&!!m['name'].trim()&&typeof m['reference']==='string'
    && ['dosage','unit','expirationDate'].every(k=>m[k]===null||typeof m[k]==='string')
    && (m['availableQuantity']===null||(Number.isSafeInteger(m['availableQuantity'])&&Number(m['availableQuantity'])>=0));
}
@Injectable({providedIn:'root'})
export class PrescriptionCatalog {
  private api=inject(Api);
  async load():Promise<PrescriptionMedication[]>{
    const list=await this.api.list<unknown>('medications/prescription-catalog');
    if(!list.every(catalogMedication)||new Set(list.map(m=>m.id)).size!==list.length)throw Error('Catalogue MS4 invalide. Actualisez avant de prescrire.');
    return list.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  }
}
