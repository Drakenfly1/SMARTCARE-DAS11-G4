import { Component, inject, signal, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../../auth/auth.service';
import { Api, errorText, segment, Page, localDate } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
interface PatientInput {firstName:string;lastName:string;birthDate:string;gender:string;phone:string;email:string;address:string;nationalId:string;insuranceProvider:string;insurancePolicyNumber:string}
interface Patient extends PatientInput{id:number;createdAt:string}
import { eventName } from './patient.api';
interface PatientEvent{id:number;type:string;appointmentId:string;appointmentDateTime:string;receivedAt:string}
const blank=():PatientInput=>({firstName:'',lastName:'',birthDate:'',gender:'',phone:'',email:'',address:'',nationalId:'',insuranceProvider:'',insurancePolicyNumber:''});
@Component({selector:'app-patients',imports:[FormsModule,Icon,DatePipe],templateUrl:'./patients.html'})
export class Patients implements OnInit{
 readonly auth=inject(AuthService);readonly eventName=eventName;readonly detailLoading=signal(false);readonly detailError=signal('');private api=inject(Api);readonly data=signal<Page<Patient>|null>(null);readonly error=signal('');readonly message=signal('');readonly loading=signal(false);readonly busy=signal(false);readonly editing=signal(false);readonly detail=signal<Patient|null>(null);readonly events=signal<Page<PatientEvent>|null>(null);readonly eventError=signal('');readonly eventLoading=signal(false);readonly today=localDate();name='';nationalId='';page=0;input=blank();id:number|null=null;
 private sequence=0;private eventSequence=0;private detailSequence=0;
 ngOnInit(){void this.load();}
 async load(page=0){const v=++this.sequence;this.loading.set(true);this.error.set('');this.page=page;try{const search=this.name.trim()||this.nationalId.trim();const result=await this.api.page<Patient>(search?'patients/search':'patients',{page,size:20,...(search?{name:this.name.trim(),nationalId:this.nationalId.trim()}: {})});if(v===this.sequence)this.data.set(result);}catch(e){if(v===this.sequence){this.data.set(null);this.error.set(errorText(e));}}finally{if(v===this.sequence)this.loading.set(false);}}
 open(p?:Patient){if(!this.auth.canManagePatients)return;this.id=p?.id??null;this.input=p?{firstName:p.firstName??'',lastName:p.lastName??'',birthDate:p.birthDate??'',gender:p.gender??'',phone:p.phone??'',email:p.email??'',address:p.address??'',nationalId:p.nationalId??'',insuranceProvider:p.insuranceProvider??'',insurancePolicyNumber:p.insurancePolicyNumber??''}:blank();this.editing.set(true);this.message.set('');}
 async show(p:Patient){
   const version=++this.detailSequence;this.eventSequence++;this.detail.set(null);this.detailLoading.set(true);this.detailError.set('');
   try{const current=await this.api.get<Patient>('patients/'+segment(p.id));if(version!==this.detailSequence)return;this.detail.set(current);await this.loadEvents(p.id);}
   catch(e){if(version===this.detailSequence)this.detailError.set(errorText(e));}
   finally{if(version===this.detailSequence)this.detailLoading.set(false);}
 }
 closeDetail(){this.detailSequence++;this.eventSequence++;this.detail.set(null);this.detailLoading.set(false);this.detailError.set('');}
 async loadEvents(id:number,page=0){const version=++this.eventSequence;this.eventLoading.set(true);this.events.set(null);this.eventError.set('');try{const response=await this.api.page<PatientEvent>('patients/'+segment(id)+'/notifications',{page,size:20});if(version===this.eventSequence)this.events.set(response);}catch(e){if(version===this.eventSequence)this.eventError.set(errorText(e));}finally{if(version===this.eventSequence)this.eventLoading.set(false);}}
 async save(f:NgForm){if(!this.auth.canManagePatients||this.busy()||f.invalid)return;this.busy.set(true);try{if(this.id===null)await this.api.post('patients',this.input);else await this.api.put('patients/'+segment(this.id),this.input);this.message.set('Dossier patient enregistré.');this.editing.set(false);this.closeDetail();await this.load(this.page);}catch(e){this.error.set(errorText(e,true));}finally{this.busy.set(false);}}
 async remove(p:Patient){if(!this.auth.canManagePatients||this.busy()||!confirm('Supprimer ce dossier patient ?'))return;this.busy.set(true);try{await this.api.delete('patients/'+segment(p.id));this.message.set('Dossier supprimé.');this.closeDetail();await this.load();}catch(e){this.error.set(errorText(e,true));}finally{this.busy.set(false);}}
}
