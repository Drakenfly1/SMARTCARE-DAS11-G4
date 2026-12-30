import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../auth/auth.service';
import { Api, errorText, localDate, statusLabel } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { PatientOverview } from '../patients/patient-overview';
import { Appointment } from '../appointments/appointment.models';
import { Medication, Stock } from '../pharmacy/pharmacy.models';

interface Metric {label:string;value:string|number;sub:string;icon:string;link:string;error?:boolean}
interface ChartBar {label:string;count:number;status:string}
const dayKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const localAppointmentDay=(value:string)=>{const d=new Date(value);return Number.isFinite(d.getTime())?dayKey(d):'';};

@Component({selector:'app-home',imports:[RouterLink,Icon,DatePipe,PatientOverview],templateUrl:'./home.html',styleUrl:'./home.css'})
export class Home implements OnInit {
  readonly auth=inject(AuthService);
  private api=inject(Api);
  readonly loading=signal(false);
  readonly metrics=signal<Metric[]>([]);
  readonly issues=signal<string[]>([]);
  readonly checkedAt=signal<Date|null>(null);
  readonly appointments=signal<Appointment[]>([]);
  readonly stocks=signal<Stock[]>([]);
  readonly meds=signal<Medication[]>([]);
  readonly apptReady=signal(false);
  readonly stockReady=signal(false);
  readonly today=localDate();
  readonly statusLabel=statusLabel;
  readonly chartMode=signal<'status'|'week'>('status');

  readonly upcoming=computed(()=>this.appointments().filter(a=>new Date(a.dateTime).getTime()>=Date.now()&&['SCHEDULED','CONFIRMED'].includes(a.status)).sort((a,b)=>new Date(a.dateTime).getTime()-new Date(b.dateTime).getTime()).slice(0,5));
  readonly statusBars=computed<ChartBar[]>(()=>['SCHEDULED','CONFIRMED','DONE','CANCELLED'].map(s=>({label:statusLabel(s),count:this.appointments().filter(a=>a.status===s).length,status:s})));
  readonly weekBars=computed<ChartBar[]>(()=>{
    const today=new Date();
    const labels=new Intl.DateTimeFormat('fr-FR',{weekday:'short',day:'numeric',month:'numeric'});
    return Array.from({length:7},(_,index)=>{
      const d=new Date(today.getFullYear(),today.getMonth(),today.getDate()-6+index);
      const key=dayKey(d);
      return {label:labels.format(d),count:this.appointments().filter(a=>localAppointmentDay(a.dateTime)===key).length,status:index===6?'today':'week'};
    });
  });
  readonly bars=computed(()=>this.chartMode()==='status'?this.statusBars():this.weekBars());
  readonly chartTotal=computed(()=>this.bars().reduce((sum,b)=>sum+b.count,0));
  readonly chartMax=computed(()=>Math.max(4,Math.ceil(Math.max(0,...this.bars().map(b=>b.count))/4)*4));
  readonly chartTicks=computed(()=>[4,3,2,1,0].map(i=>i*this.chartMax()/4));
  readonly chartDescription=computed(()=>this.bars().map(b=>b.label+' : '+b.count).join(', '));
  readonly lowStocks=computed(()=>this.stocks().filter(s=>s.quantity<=s.minimumQuantity).sort((a,b)=>a.quantity-b.quantity));
  readonly canViewAppointments=()=>this.auth.hasRole('admin')||this.auth.hasRole('doctor');

  ngOnInit(){if(this.auth.isLoggedIn&&!this.auth.isPatient)void this.load();}

  name(id:string){return this.meds().find(m=>m.id===id)?.name??'Médicament '+id;}

  async load(){
    if(this.loading())return;
    this.loading.set(true);
    this.issues.set([]);
    this.apptReady.set(false);
    this.stockReady.set(false);
    const tasks:{label:string;icon:string;link:string;run:()=>Promise<{value:number|string,sub:string}>}[]=[];
    if(this.auth.canReadPatients)tasks.push({label:'Patients',icon:'users',link:'/patients',run:async()=>{
      const p=await this.api.page('patients',{size:1});
      return {value:p.totalElements,sub:'Dossiers enregistrés · MS1'};
    }});
    if(this.auth.canAccessAppointments&&this.canViewAppointments())tasks.push({label:this.auth.hasRole('admin')?'Rendez-vous':'Mes rendez-vous',icon:'calendar',link:'/appointments',run:async()=>{
      const xs=await this.api.list<Appointment>(this.auth.hasRole('admin')?'appointments':'appointments/my');
      this.appointments.set(xs);this.apptReady.set(true);
      return {value:xs.length,sub:xs.filter(a=>localAppointmentDay(a.dateTime)===localDate()).length+' aujourd’hui · MS2'};
    }});
    if(this.auth.canReadPrescriptions)tasks.push({label:'Ordonnances',icon:'file',link:'/prescriptions',run:async()=>{
      const p=await this.api.page('prescriptions',{size:1,...(this.auth.isClinicalDoctor&&!this.auth.isAdministrator&&!this.auth.canAccessPharmacy?{doctorId:this.auth.subject}:{})});
      return {value:p.totalElements,sub:'Ordonnances accessibles · MS3'};
    }});
    if(this.auth.canAccessPharmacy){
      tasks.push({label:'Médicaments',icon:'pill',link:'/pharmacy',run:async()=>{
        const m=await this.api.list<Medication>('medications');this.meds.set(m);return{value:m.length,sub:'Références du catalogue · MS4'};
      }});
      tasks.push({label:'Stocks faibles',icon:'alert',link:'/pharmacy',run:async()=>{
        const s=await this.api.list<Stock>('stocks');this.stocks.set(s);this.stockReady.set(true);return{value:s.filter(x=>x.quantity<=x.minimumQuantity).length,sub:s.length+' articles suivis · MS4'};
      }});
      tasks.push({label:'Délivrances',icon:'box',link:'/dispensations',run:async()=>{
        const p=await this.api.page('dispensations',{size:1});return{value:p.totalElements,sub:'Délivrances enregistrées · MS4'};
      }});
    }
    this.metrics.set(tasks.map(t=>({label:t.label,icon:t.icon,link:t.link,value:'…',sub:'Chargement'})));
    await Promise.all(tasks.map(async(t,i)=>{
      try{
        const v=await t.run();this.metrics.update(m=>m.map((x,j)=>i===j?{...x,...v}:x));
      }catch(e){
        this.metrics.update(m=>m.map((x,j)=>i===j?{...x,value:'—',sub:'Données indisponibles',error:true}:x));
        this.issues.update(xs=>[...xs,t.label+' : '+errorText(e)]);
      }
    }));
    this.checkedAt.set(tasks.length?new Date():null);
    this.loading.set(false);
  }
}
