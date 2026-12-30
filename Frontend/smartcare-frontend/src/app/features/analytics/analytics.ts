import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Api, errorText } from '../../shared/api.service';
import { Icon } from '../../shared/icon';

interface SmartStats {
  mode:'live'; generatedAt:string;
  totalPatients:number|null; totalAppointments:number|null; totalPrescriptions:number|null;
  totalDispensations:number|null; totalStocks:number|null; lowStocks:number|null;
  appointmentStatuses:Record<string,number>|null;
  appointmentTrend:{date:string;count:number}[]|null;
  forecast:{estimatedNext7Days:number;historyDays:number;observedCompleted:number;method:string}|null;
  topMedications:{name:string;quantity:number}[]|null;
  sources:Record<string,{status:string}>;
}
const labels:Record<string,string>={ok:'Disponible',forbidden:'Accès non autorisé',unavailable:'Service indisponible',invalid_response:'Réponse inattendue',bounded:'Volume trop important',changed:'Données modifiées pendant le calcul'};
const statusNames:Record<string,string>={SCHEDULED:'Planifiés',CONFIRMED:'Confirmés',DONE:'Terminés',CANCELLED:'Annulés',OTHER:'Autres'};
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0;
export function validStats(d:SmartStats):boolean {
  return !!d&&d.mode==='live'&&typeof d.generatedAt==='string'&&Number.isFinite(Date.parse(d.generatedAt))
    &&!!d.sources&&typeof d.sources==='object'
    &&[d.totalPatients,d.totalAppointments,d.totalPrescriptions,d.totalDispensations,d.totalStocks,d.lowStocks].every(v=>v===null||nonnegative(v))
    &&(d.appointmentStatuses===null||(typeof d.appointmentStatuses==='object'&&!Array.isArray(d.appointmentStatuses)&&Object.values(d.appointmentStatuses).every(nonnegative)))
    &&(d.appointmentTrend===null||(Array.isArray(d.appointmentTrend)&&d.appointmentTrend.every(v=>v&&typeof v.date==='string'&&nonnegative(v.count))))
    &&(d.forecast===null||(!!d.forecast&&nonnegative(d.forecast.estimatedNext7Days)&&nonnegative(d.forecast.historyDays)&&nonnegative(d.forecast.observedCompleted)&&d.forecast.method==='moving_average'))
    &&(d.topMedications===null||(Array.isArray(d.topMedications)&&d.topMedications.every(m=>m&&typeof m.name==='string'&&nonnegative(m.quantity))));
}
@Component({
  selector:'app-analytics',imports:[Icon,DatePipe],styleUrl:'./analytics.css',templateUrl:'./analytics.html'
})
export class Analytics implements OnInit {
  private api=inject(Api);
  readonly loading=signal(false);
  readonly error=signal('');
  readonly data=signal<SmartStats|null>(null);
  readonly metrics=computed(()=>{
    const d=this.data();
    if(!d)return [];
    return [
      {label:'Patients',value:d.totalPatients,source:'patients',service:'MS1',icon:'users'},
      {label:'Rendez-vous',value:d.totalAppointments,source:'appointments',service:'MS2',icon:'calendar'},
      {label:'Ordonnances',value:d.totalPrescriptions,source:'prescriptions',service:'MS3',icon:'file'},
      {label:'Délivrances',value:d.totalDispensations,source:'dispensations',service:'MS4',icon:'box'},
      {label:'Stocks suivis',value:d.totalStocks,source:'stocks',service:'MS4',icon:'pill'},
      {label:'Stocks au seuil',value:d.lowStocks,source:'stocks',service:'MS4',icon:'alert'},
    ];
  });
  readonly bars=computed(()=>Object.entries(this.data()?.appointmentStatuses??{}).map(([s,v])=>({label:statusNames[s]??s,value:v,status:s})));
  readonly barMax=computed(()=>Math.max(1,...this.bars().map(b=>b.value)));
  readonly trendMax=computed(()=>Math.max(1,...(this.data()?.appointmentTrend??[]).map(d=>d.count)));
  readonly medMax=computed(()=>Math.max(1,...(this.data()?.topMedications??[]).map(m=>m.quantity)));
  readonly serviceStates=computed(()=>[
    {label:'Dossiers patients',source:'patients',service:'MS1'},
    {label:'Agenda médical',source:'appointments',service:'MS2'},
    {label:'Ordonnances',source:'prescriptions',service:'MS3'},
    {label:'Inventaire',source:'stocks',service:'MS4'},
    {label:'Délivrances',source:'dispensations',service:'MS4'},
  ]);
  sourceStatus(name:string){return this.data()?.sources?.[name]?.status??'unavailable';}
  sourceLabel(name:string){return labels[this.sourceStatus(name)]??'Indisponible';}
  ngOnInit(){void this.load();}
  async load(){
    if(this.loading())return;
    this.loading.set(true);this.error.set('');this.data.set(null);
    try{
      const d=await this.api.get<SmartStats>('smart/stats');
      if(!validStats(d))throw Error('Le MS5 doit être mis à jour : contrat analytique live attendu.');
      this.data.set(d);
    }catch(e){this.error.set(errorText(e));}finally{this.loading.set(false);}
  }
}
