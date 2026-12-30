import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map, Observable, timeout } from 'rxjs';

export interface Page<T> { content:T[]; page?:number; number?:number; size:number; totalElements:number; totalPages:number }
export function normalizePage<T>(body:unknown):Page<T> {
  if (!body || typeof body !== 'object') throw Error('Le service n’a pas retourné une page valide.');
  const raw = body as Record<string,unknown>;
  const meta = raw['page'] && typeof raw['page'] === 'object'
    ? raw['page'] as Record<string,unknown> : raw;
  const count = meta['totalElements'], pages = meta['totalPages'], size = meta['size'];
  const index = meta['number'] ?? (typeof raw['page'] === 'number' ? raw['page'] : 0);
  const integer = (v:unknown):v is number => typeof v==='number' && Number.isInteger(v) && v>=0;
  if (!Array.isArray(raw['content']) || !integer(count) || !integer(pages) ||
      !integer(size) || size===0 || !integer(index)) throw Error('Le service n’a pas retourné une page valide.');
  return {content:raw['content'] as T[],number:index,page:index,size,totalElements:count,totalPages:pages};
}
export function checked<T>(body:T):T {
  if (body && typeof body === 'object' && 'degraded' in body && body.degraded) throw Error('Service temporairement indisponible (réponse de repli du Gateway).');
  return body;
}
export function errorText(error:unknown, write=false):string {
  if (error instanceof HttpErrorResponse) {
    switch(error.status) {
      case 401:return 'Session expirée ou jeton refusé. Reconnectez-vous si nécessaire.';
      case 403:return 'Accès refusé : vérifiez les rôles Keycloak de ce compte.';
      case 404:return 'Ressource introuvable ou route non configurée.';
      case 409:return 'Conflit métier : état modifié, stock insuffisant ou donnée déjà existante. Actualisez les données.';
      case 400:return 'Données invalides. Vérifiez les champs requis.';
      default: if(error.status===0 || error.status>=500) return write?'Résultat non confirmé. Actualisez avant de réessayer.':'Service indisponible. Vérifiez le Gateway et le microservice concerné.';
    }
    return 'Requête refusée (HTTP '+error.status+').';
  }
  return write?'Résultat non confirmé. Actualisez avant de réessayer.': (error instanceof Error?error.message:'Erreur inattendue.');
}
@Injectable({providedIn:'root'})
export class Api {
  private http=inject(HttpClient);
  private url(path:string){return '/api/'+path.replace(/^\//,'');}
  private req<T>(obs:Observable<T>):Promise<T>{return firstValueFrom(obs.pipe(timeout(18000),map(checked)));}
  get<T>(path:string, params:Record<string,string|number>={}):Promise<T>{
    let p=new HttpParams(); for(const [k,v] of Object.entries(params)) if(v!=='') p=p.set(k,String(v));
    return this.req(this.http.get<T>(this.url(path),{params:p}));
  }
  async list<T>(path:string,params:Record<string,string|number>={}):Promise<T[]>{
    const data=await this.get<T[]>(path,params); if(!Array.isArray(data)) throw Error('Le service n’a pas retourné une liste valide.'); return data;
  }
  async page<T>(path:string,params:Record<string,string|number>={}):Promise<Page<T>>{
    return normalizePage<T>(await this.get<unknown>(path,params));
  }
  post<T>(path:string,data:unknown=null){return this.req(this.http.post<T>(this.url(path),data));}
  put<T>(path:string,data:unknown){return this.req(this.http.put<T>(this.url(path),data));}
  patch<T>(path:string,data:unknown=null){return this.req(this.http.patch<T>(this.url(path),data));}
  delete(path:string){return this.req(this.http.delete<unknown>(this.url(path)));}
}
export const segment=(v:string|number)=>encodeURIComponent(String(v));
export const localDate=()=>{ const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
export const statusLabel=(s:string)=>({SCHEDULED:'Planifié',CONFIRMED:'Confirmé',CANCELLED:'Annulé',DONE:'Terminé',DRAFT:'Brouillon',ISSUED:'Émise',DISPENSED:'Délivrée',EXPIRED:'Expirée',DISPENSED_LOCALLY:'Enregistrée',PUBLISHED_TO_BROKER:'Publié',PENDING:'En attente',ENTRY:'Entrée',EXIT:'Sortie'} as Record<string,string>)[s]??s;
