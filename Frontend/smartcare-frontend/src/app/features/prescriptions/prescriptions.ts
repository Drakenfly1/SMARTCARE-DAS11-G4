import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Api, Page, errorText, localDate, segment, statusLabel } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { AuthService } from '../../auth/auth.service';
import { Prescription, History, ItemInput, newItem } from './prescription.models';
import { PrescriptionCatalog, PrescriptionMedication, expiredMedication } from './prescription-catalog';
import { MedicationPicker } from './medication-picker';
import { PatientApi } from '../patients/patient.api';
import { PatientPicker } from '../patients/patient-picker';
@Component({selector:'app-prescriptions',imports:[FormsModule,RouterLink,DatePipe,Icon,PatientPicker,MedicationPicker],templateUrl:'./prescriptions.html',styleUrl:'./prescriptions.css'})
export class Prescriptions implements OnInit{
 readonly auth=inject(AuthService);private api=inject(Api);private catalog=inject(PrescriptionCatalog);private patients=inject(PatientApi);
 readonly data=signal<Page<Prescription>|null>(null);readonly loading=signal(false);readonly error=signal('');readonly actionError=signal('');readonly busy=signal(false);readonly message=signal('');readonly detail=signal<Prescription|null>(null);readonly detailLoading=signal(false);readonly history=signal<History[]>([]);readonly historyError=signal('');readonly creating=signal(false);readonly editing=signal(false);readonly adding=signal(false);readonly meds=signal<PrescriptionMedication[]>([]);readonly catalogLoading=signal(false);readonly catalogError=signal('');readonly catalogReady=signal(false);readonly patientNames=signal<Record<string,string>>({});readonly today=localDate();readonly statusLabel=statusLabel;readonly states=['DRAFT','ISSUED','DISPENSED','CANCELLED','EXPIRED'];
 page=0;patientFilter='';statusFilter='';form={patientId:'',appointmentId:'',validUntil:'',notes:''};items:ItemInput[]=[newItem()];item=newItem();edit={validUntil:'',notes:''};private seq=0;private detailSeq=0;
 get onlyMine(){return this.auth.isClinicalDoctor&&!this.auth.isAdministrator&&!this.auth.canAccessPharmacy;}
 owns(p:Prescription){return this.auth.isClinicalDoctor&&this.auth.subject===p.doctorId;}
 ngOnInit(){void this.load();}
 async load(page=0){const n=++this.seq;this.loading.set(true);this.error.set('');this.page=page;try{const response=await this.api.page<Prescription>('prescriptions',{page,size:20,patientId:this.patientFilter.trim(),status:this.statusFilter,...(this.onlyMine?{doctorId:this.auth.subject}:{})});if(n===this.seq){this.data.set(response);void this.resolvePatientNames(response.content);}}catch(e){if(n===this.seq){this.data.set(null);this.error.set(errorText(e));}}finally{if(n===this.seq)this.loading.set(false);}}
 async show(id:string){const n=++this.detailSeq;this.detailLoading.set(true);this.actionError.set('');this.historyError.set('');this.editing.set(false);this.adding.set(false);this.history.set([]);this.detail.set(null);try{const p=await this.api.get<Prescription>('prescriptions/'+segment(id));if(n!==this.detailSeq)return;if(this.onlyMine&&p.doctorId!==this.auth.subject)throw Error('Cette ordonnance ne fait pas partie de votre espace.');this.detail.set(p);void this.resolvePatientNames([p]);try{const h=await this.api.list<History>('prescriptions/'+segment(id)+'/history');if(n===this.detailSeq)this.history.set(h);}catch(e){if(n===this.detailSeq)this.historyError.set(errorText(e));}}catch(e){if(n===this.detailSeq)this.actionError.set(errorText(e));}finally{if(n===this.detailSeq)this.detailLoading.set(false);}}
 closeDetail(){this.detailSeq++;this.detail.set(null);this.detailLoading.set(false);}
 async start(){if(!this.auth.isClinicalDoctor||this.busy())return;this.form={patientId:'',appointmentId:'',validUntil:'',notes:''};this.items=[newItem()];this.actionError.set('');this.closeDetail();this.creating.set(true);void this.loadCatalog();}
 async loadCatalog(){if(this.catalogLoading()||!this.auth.isClinicalDoctor)return;this.catalogLoading.set(true);this.catalogReady.set(false);this.catalogError.set('');try{this.meds.set(await this.catalog.load());this.catalogReady.set(true);}catch(e){this.meds.set([]);this.catalogError.set(errorText(e));}finally{this.catalogLoading.set(false);}}
 chooseMedication(line:ItemInput,m:PrescriptionMedication|null){if(this.busy())return;line.medicationId=m?.id??'';line.medicationName=m?.name??'';}
 lookup(id:string){return this.meds().find(m=>m.id===id);}
 stockWarning(line:ItemInput, lines:ItemInput[]=this.items){const m=this.lookup(line.medicationId);if(!m)return '';if(m.availableQuantity===null)return 'Stock non configuré. La pharmacie vérifiera la disponibilité.';const total=lines.filter(x=>x.medicationId===line.medicationId).reduce((sum,x)=>sum+(Number(x.quantity)||0),0);return total>m.availableQuantity?'Quantité totale supérieure au stock actuel ('+m.availableQuantity+'). La délivrance sera contrôlée par la pharmacie.':'';}
 appendItems(lines:ItemInput[],item:ItemInput):ItemInput[]{return [...lines,item];}
 get readyToSave(){return this.catalogReady()&&!!this.form.patientId&&this.items.every(i=>this.validItem(i));}
 get selectedCount(){return this.items.filter(i=>!!this.lookup(i.medicationId)).length;}
 startAdding(){this.adding.set(!this.adding());if(this.adding()){this.item=newItem();void this.loadCatalog();}}
 private async resolvePatientNames(rows:Prescription[]){if(!this.auth.canReadPatients)return;const ids=[...new Set(rows.map(p=>String(p.patientId)))].filter(id=>/^\d+$/.test(id)&&Number.isSafeInteger(Number(id))&&!this.patientNames()[id]);await Promise.all(ids.map(async id=>{try{const p=await this.patients.get(Number(id));const name=[p.firstName,p.lastName].filter(Boolean).join(' ');if(name)this.patientNames.update(map=>({...map,[id]:name}));}catch{/* show the dossier ID, never invent a name */}}));}
 patientName(id:string){return this.patientNames()[id]||'Dossier #'+id;}
 addLine(){this.items.push(newItem());}
 dropLine(i:number){if(this.items.length>1)this.items.splice(i,1);}
 validItem(i:ItemInput){const med=this.lookup(i.medicationId);return this.catalogReady()&&!!med&&!expiredMedication(med)&&med.name===i.medicationName&&!!(i.dosage.trim()&&i.frequency.trim())&&Number.isInteger(i.quantity)&&i.quantity>0&&Number.isInteger(i.durationDays)&&i.durationDays>0;}
 async create(f:NgForm){if(f.invalid||this.busy()||!this.auth.isClinicalDoctor||!this.form.patientId.trim()||!this.readyToSave)return;this.busy.set(true);this.actionError.set('');try{const p=await this.api.post<Prescription>('prescriptions',{...this.form,patientId:this.form.patientId.trim(),appointmentId:this.form.appointmentId.trim()||null,validUntil:this.form.validUntil||null,items:this.items});this.creating.set(false);this.message.set('Brouillon enregistré.');await this.load();await this.show(p.id);}catch(e){this.actionError.set(errorText(e,true));}finally{this.busy.set(false);}}
 startEdit(p:Prescription){if(!this.owns(p)||p.status!=='DRAFT')return;this.edit={notes:p.notes??'',validUntil:p.validUntil??''};this.editing.set(true);}
 async update(p:Prescription,f:NgForm){if(f.invalid||!this.owns(p)||p.status!=='DRAFT')return;await this.run(p,()=>this.api.put('prescriptions/'+segment(p.id),{...this.edit,validUntil:this.edit.validUntil||null}),'Ordonnance modifiée.');}
 async change(p:Prescription,action:'issue'|'cancel'){if(!this.owns(p)||(action==='issue'&&p.status!=='DRAFT')||(action==='cancel'&&!['DRAFT','ISSUED'].includes(p.status)))return;if(!confirm(action==='issue'?'Émettre cette ordonnance ?':'Annuler cette ordonnance ?'))return;await this.run(p,()=>this.api.post('prescriptions/'+segment(p.id)+'/'+action),action==='issue'?'Ordonnance émise.':'Ordonnance annulée.');}
 async add(p:Prescription,f:NgForm){if(f.invalid||!this.owns(p)||p.status!=='DRAFT'||!this.validItem(this.item))return;await this.run(p,()=>this.api.post('prescriptions/'+segment(p.id)+'/items',this.item),'Ligne ajoutée.');if(!this.actionError())this.item=newItem();}
 async drop(p:Prescription,id:string){if(!this.owns(p)||p.status!=='DRAFT'||p.items.length<2||!confirm('Retirer cette ligne ?'))return;await this.run(p,()=>this.api.delete('prescriptions/'+segment(p.id)+'/items/'+segment(id)),'Ligne retirée.');}
 async remove(p:Prescription){if(!this.owns(p)||p.status!=='DRAFT'||this.busy()||!confirm('Supprimer définitivement ce brouillon ?'))return;this.busy.set(true);try{await this.api.delete('prescriptions/'+segment(p.id));this.closeDetail();this.message.set('Brouillon supprimé.');await this.load();}catch(e){this.actionError.set(errorText(e,true));}finally{this.busy.set(false);}}
 private async run(p:Prescription,req:()=>Promise<unknown>,message:string){if(this.busy())return;this.busy.set(true);this.actionError.set('');try{await req();this.message.set(message);await this.load(this.page);await this.show(p.id);}catch(e){this.actionError.set(errorText(e,true));}finally{this.busy.set(false);}}
}
