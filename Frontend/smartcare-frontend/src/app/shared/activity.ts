import { Injectable, inject, signal } from '@angular/core';
import { HttpInterceptorFn, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { tap } from 'rxjs';

export interface ApiActivity { at:number; method:string; route:string; service:string; status:string; duration:number; ok:boolean }
const routeParts=new Set(['api','patients','search','notifications','prescriptions','appointments','my','availability','instance','confirm','complete','cancel','doctors','me','medications','categories','stocks','alerts','settings','stock-movements','entry','exit','dispensations','verification','dispense','items','issue','history','smart','stats']);
export function safeRoute(url:string):string{return url.split('?')[0].split('/').map(p=>!p||routeParts.has(p)?p:':id').join('/');}
export function serviceOf(path:string):string {
  const main=path.split('/')[2];
  return ['patients'].includes(main)?'MS1 · Patients':['appointments','doctors'].includes(main)?'MS2 · Rendez-vous':main==='prescriptions'?'MS3 · Ordonnances':main==='smart'?'MS5 · Smart':'MS4 · Pharmacie';
}
@Injectable({providedIn:'root'})
export class Activity {
  readonly rows=signal<ApiActivity[]>([]);
  add(row:ApiActivity){this.rows.update(xs=>[row,...xs].slice(0,100));}
  clear(){this.rows.set([]);}
}
export const activityInterceptor:HttpInterceptorFn=(req,next)=>{
  const activity=inject(Activity);
  if(!req.url.startsWith('/api/'))return next(req);
  const start=performance.now(),route=safeRoute(req.url),service=serviceOf(route);
  const add=(status:string,ok:boolean)=>activity.add({at:Date.now(),method:req.method,route,service,status,duration:Math.round(performance.now()-start),ok});
  return next(req).pipe(tap({
    next:event=>{if(event instanceof HttpResponse){const degraded=event.body && typeof event.body==='object' && 'degraded' in event.body && event.body.degraded;add(degraded?'Repli':String(event.status),!degraded);}},
    error:err=>add(err instanceof HttpErrorResponse?String(err.status||'Réseau'):'Erreur',false)
  }));
};
