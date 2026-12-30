import { Injectable, inject } from '@angular/core';
import { Api, localDate, segment } from '../../shared/api.service';

export interface PatientInput {
  firstName:string; lastName:string; birthDate:string; gender:string; phone:string;
  email:string; address:string; nationalId:string; insuranceProvider:string; insurancePolicyNumber:string;
}
export type PatientProfile = { [K in keyof PatientInput]: PatientInput[K] | null } & { id:number; createdAt:string };
export interface PatientEvent {
  id:number; eventId:string; type:string; appointmentId:string; appointmentDateTime:string; receivedAt:string;
}
export const blankPatient = ():PatientInput => ({
  firstName:'',lastName:'',birthDate:'',gender:'',phone:'',email:'',address:'',nationalId:'',insuranceProvider:'',insurancePolicyNumber:''
});
export const patientInput = (p:PatientProfile):PatientInput => {
  const result=blankPatient();
  for(const key of Object.keys(result) as (keyof PatientInput)[]) result[key]=p[key]??'';
  return result;
};
export const patientComplete = (p:PatientProfile|null):boolean =>
  !!(p?.firstName?.trim()&&p.lastName?.trim()&&p.birthDate&&p.birthDate<=localDate()&&
     ['MALE','FEMALE'].includes(p.gender??'')&&p.nationalId?.trim());
export const eventName = (type:string):string => ({
  APPOINTMENT_CREATED:'Rendez-vous planifié', APPOINTMENT_RESCHEDULED:'Rendez-vous reprogrammé',
  APPOINTMENT_CONFIRMED:'Rendez-vous confirmé', APPOINTMENT_CANCELLED:'Rendez-vous annulé',
  APPOINTMENT_COMPLETED:'Consultation terminée'
} as Record<string,string>)[type]??type;
export const eventTone = (type:string):string => ({
  APPOINTMENT_CREATED:'scheduled', APPOINTMENT_RESCHEDULED:'pending', APPOINTMENT_CONFIRMED:'confirmed',
  APPOINTMENT_CANCELLED:'cancelled', APPOINTMENT_COMPLETED:'done'
} as Record<string,string>)[type]??'draft';

@Injectable({providedIn:'root'})
export class PatientApi {
  private api=inject(Api);
  async myProfile():Promise<PatientProfile>{
    const p=await this.api.get<PatientProfile>('patients/me');
    if(!p||!Number.isSafeInteger(p.id)||p.id<=0) throw Error('Profil patient invalide.');
    return p;
  }
  updateMyProfile(input:PatientInput){return this.api.put<PatientProfile>('patients/me',input);}
  myNotifications(page=0,size=20){return this.api.page<PatientEvent>('patients/me/notifications',{page,size});}
  get(id:number){return this.api.get<PatientProfile>('patients/'+segment(id));}
  search(page=0,name='',nationalId='',size=20){
    return this.api.page<PatientProfile>(name||nationalId?'patients/search':'patients',{page,size,...(name||nationalId?{name,nationalId}:{})});
  }
}
