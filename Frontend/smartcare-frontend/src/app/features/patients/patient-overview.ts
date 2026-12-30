import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { Api, Page, errorText, statusLabel } from '../../shared/api.service';
import { PatientApi, PatientProfile, PatientEvent, patientComplete, eventName, eventTone } from './patient.api';
import { Appointment } from '../appointments/appointment.models';

@Component({selector:'app-patient-overview',imports:[RouterLink,DatePipe,Icon],templateUrl:'./patient-overview.html',styleUrl:'./patient-overview.css'})
export class PatientOverview implements OnInit {
  private patients=inject(PatientApi);
  private api=inject(Api);
  readonly profile=signal<PatientProfile|null>(null);
  readonly appointments=signal<Appointment[]|null>(null);
  readonly events=signal<Page<PatientEvent>|null>(null);
  readonly loading=signal(false);
  readonly errors=signal<string[]>([]);
  readonly complete=patientComplete;
  readonly statusLabel=statusLabel;
  readonly eventName=eventName;
  readonly eventTone=eventTone;
  readonly upcoming=computed(()=> (this.appointments()??[]).filter(a=>['SCHEDULED','CONFIRMED'].includes(a.status)&&new Date(a.dateTime).getTime()>=Date.now()).sort((a,b)=>a.dateTime.localeCompare(b.dateTime)));
  private personalError(e:unknown,kind:'appointments'|'notifications'){
    if(e instanceof HttpErrorResponse&&((kind==='appointments'&&e.status===404)||(kind==='notifications'&&[400,404].includes(e.status))))
      return (kind==='appointments'?'Rendez-vous : MS2':'Notifications : MS1')+' — route personnelle absente ou incompatible (HTTP '+e.status+'). Vérifier le déploiement du backend V5/V6.';
    return (kind==='appointments'?'Rendez-vous : ':'Notifications : ')+errorText(e);
  }
  ngOnInit(){void this.load();}
  async load(){
    if(this.loading())return;
    this.loading.set(true);this.errors.set([]);this.profile.set(null);this.events.set(null);this.appointments.set(null);
    try{
      const p=await this.patients.myProfile();this.profile.set(p);
      await Promise.all([
        this.api.list<Appointment>('appointments/me').then(xs=>this.appointments.set(xs.filter(a=>String(a.patientId)===String(p.id)))).catch(e=>this.errors.update(xs=>[...xs,this.personalError(e,'appointments')])),
        this.patients.myNotifications(0,5).then(x=>this.events.set(x)).catch(e=>this.errors.update(xs=>[...xs,this.personalError(e,'notifications')]))
      ]);
    }catch(e){this.errors.set(['Profil : '+errorText(e)]);}
    finally{this.loading.set(false);}
  }
}
