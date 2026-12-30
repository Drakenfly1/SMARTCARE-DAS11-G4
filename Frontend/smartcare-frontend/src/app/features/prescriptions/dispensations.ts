import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Api, Page, errorText, segment, statusLabel } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { AuthService } from '../../auth/auth.service';
import { Dispensation, Prescription, Verification } from './prescription.models';
import { Medication, Stock } from '../pharmacy/pharmacy.models';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
@Component({selector:'app-dispensations',imports:[FormsModule,DatePipe,Icon,RouterLink],templateUrl:'./dispensations.html',styleUrl:'./dispensations.css'})
export class Dispensations implements OnInit,OnDestroy{
 readonly auth=inject(AuthService);private api=inject(Api);private route=inject(ActivatedRoute);
 readonly data=signal<Page<Dispensation>|null>(null);readonly queue=signal<Page<Prescription>|null>(null);readonly verification=signal<Verification|null>(null);readonly selected=signal<Dispensation|null>(null);readonly prescription=signal<Prescription|null>(null);readonly stocks=signal<Stock[]>([]);readonly meds=signal<Medication[]>([]);readonly stockReady=signal(false);readonly checkComplete=signal(false);readonly loading=signal(false);readonly checking=signal(false);readonly busy=signal(false);readonly error=signal('');readonly queueError=signal('');readonly actionError=signal('');readonly message=signal('');readonly syncWarning=signal('');readonly id=signal('');readonly statusLabel=statusLabel;readonly tab=signal<'work'|'history'>('work');
 page=0;queuePage=0;private alive=true;private version=0;
 readonly required=computed(()=>{const map=new Map<string,number>();for(const i of this.prescription()?.items??[])map.set(i.medicationId,(map.get(i.medicationId)??0)+i.quantity);return [...map].map(([medicationId,quantity])=>({medicationId,quantity,stock:this.stocks().find(s=>s.medicationId===medicationId)?.quantity}));});
 readonly stockInsufficient=computed(()=>this.stockReady()&&this.required().some(i=>i.stock===undefined||i.stock<i.quantity));
 readonly canDispense=computed(()=>this.auth.canAccessPharmacy&&this.checkComplete()&&!this.selected()&&this.verification()?.issuedAndNotExpired===true&&this.prescription()?.id===this.id()&&this.prescription()?.status==='ISSUED'&&this.stockReady()&&this.required().length>0&&!this.stockInsufficient()&&!this.busy()&&!this.checking()&&this.verification()?.prescriptionId===this.id().trim().toLowerCase());
 ngOnInit(){void this.load();const id=this.route.snapshot.queryParamMap.get('id');if(id&&uuid.test(id)){this.id.set(id.toLowerCase());void this.inspect();}}
 ngOnDestroy(){this.alive=false;this.version++;}
 setId(value:string){if(this.busy())return;this.version++;this.id.set(value.trim().toLowerCase());this.checking.set(false);this.checkComplete.set(false);this.verification.set(null);this.selected.set(null);this.prescription.set(null);this.syncWarning.set('');this.message.set('');this.actionError.set('');}
 stockOf(id:string){return this.stockReady()?this.stocks().find(s=>s.medicationId===id)?.quantity??0:null;}
 name(id:string){return this.meds().find(m=>m.id===id)?.name??this.prescription()?.items.find(i=>i.medicationId===id)?.medicationName??id;}
 async load(page=this.page){this.loading.set(true);this.error.set('');this.page=page;await Promise.all([
  this.api.page<Dispensation>('dispensations',{page,size:20}).then(x=>this.data.set(x)).catch(e=>{this.data.set(null);this.error.set(errorText(e));}),
  this.loadQueue(this.queuePage),this.reloadStock()
 ]);this.loading.set(false);}
 async loadQueue(page=0){this.queuePage=page;this.queueError.set('');if(!this.auth.canReadPrescriptions){this.queue.set(null);this.queueError.set('Le rôle realm PHARMACIEN est nécessaire pour consulter les ordonnances MS3.');return;}try{this.queue.set(await this.api.page<Prescription>('prescriptions',{status:'ISSUED',page,size:20}));}catch(e){this.queue.set(null);this.queueError.set(errorText(e));}}
 async reloadStock(){this.stockReady.set(false);await Promise.all([this.api.list<Stock>('stocks').then(x=>{this.stocks.set(x);this.stockReady.set(true);}).catch(()=>{}),this.api.list<Medication>('medications').then(x=>this.meds.set(x)).catch(()=>{})]);}
 async pick(id:string){this.tab.set('work');this.setId(id);await this.inspect();}
 async inspect(){
   const id=this.id().trim();if(!uuid.test(id)||this.busy()){this.actionError.set('Saisissez un identifiant UUID d’ordonnance valide.');return;}
   const v=++this.version;this.checkComplete.set(false);this.checking.set(true);this.actionError.set('');this.syncWarning.set('');this.selected.set(null);this.verification.set(null);this.prescription.set(null);
   const relevant=()=>this.alive&&v===this.version;
   try{
     try{const d=await this.api.get<Dispensation>('dispensations/'+segment(id));if(relevant())this.selected.set(d);}catch(e){if(!(e instanceof HttpErrorResponse)||e.status!==404)throw e;}
     if(!relevant())return;
     const res=await Promise.allSettled([this.api.get<Verification>('dispensations/prescriptions/'+segment(id)+'/verification'),this.auth.canReadPrescriptions?this.api.get<Prescription>('prescriptions/'+segment(id)):Promise.reject(new Error('Rôle MS3 absent')),this.reloadStock()]);
     if(!relevant())return;
     if(res[0].status==='fulfilled'&&res[0].value.prescriptionId===id){this.verification.set(res[0].value);this.checkComplete.set(true);}else this.actionError.set(res[0].status==='rejected'?errorText(res[0].reason):'Réponse de vérification invalide.');
     if(res[1].status==='fulfilled')this.prescription.set(res[1].value);else this.syncWarning.set('Détails ou statut MS3 non disponibles. La délivrance reste désactivée.');
   }catch(e){if(relevant())this.actionError.set(errorText(e));}finally{if(relevant())this.checking.set(false);}
 }
 async dispense(){
   if(!this.canDispense()||!confirm('Confirmer la délivrance de cette ordonnance ? Le stock sera déduit par le backend.'))return;
   const id=this.id();this.busy.set(true);this.actionError.set('');this.message.set('');this.syncWarning.set('');
   try{
     const d=await this.api.post<Dispensation>('dispensations/prescriptions/'+segment(id)+'/dispense');
     if(!d||d.prescriptionId!==id)throw Error('Réponse de délivrance non confirmée');
     this.selected.set(d);this.message.set('Délivrance enregistrée par MS4. Vérification de la synchronisation…');
     await this.reloadStock();
     for(let attempt=0;attempt<6&&this.alive;attempt++){
       const [local,remote]=await Promise.allSettled([this.api.get<Dispensation>('dispensations/'+segment(id)),this.auth.canReadPrescriptions?this.api.get<Prescription>('prescriptions/'+segment(id)):Promise.reject('MS3 non accessible')]);
       if(!this.alive)return;
       if(local.status==='fulfilled')this.selected.set(local.value);
       if(remote.status==='fulfilled')this.prescription.set(remote.value);
       if(this.selected()?.publicationStatus==='PUBLISHED_TO_BROKER'&&this.prescription()?.status==='DISPENSED'){this.message.set('Délivrance, publication RabbitMQ et mise à jour de MS3 confirmées.');break;}
       if(attempt<5)await new Promise(r=>setTimeout(r,1500));
     }
     if(this.prescription()?.status!=='DISPENSED'||this.selected()?.publicationStatus!=='PUBLISHED_TO_BROKER')this.syncWarning.set('La délivrance locale est enregistrée. La synchronisation distante n’est pas encore confirmée ; actualisez plutôt que de redélivrer.');
     await this.load(0);
   }catch(e){this.actionError.set(errorText(e,true));this.checkComplete.set(false);this.syncWarning.set('Relancez la vérification de cette même ordonnance pour retrouver une éventuelle délivrance déjà enregistrée.');}finally{this.busy.set(false);}
 }
}
