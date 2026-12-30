import { Component, inject, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../auth/auth.service';
import { Activity } from '../../shared/activity';
import { Api,errorText } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
type Probe={name:string;id:string;path:string;allowed:boolean;params?:Record<string,string|number>;instance?:boolean;description:string};
type ProbeResult={state:'idle'|'checking'|'ok'|'fail';duration?:number;detail?:string;port?:string};
@Component({selector:'app-supervision',imports:[DatePipe,Icon],templateUrl:'./supervision.html',styleUrl:'./supervision.css'})
export class Supervision{
 readonly auth=inject(AuthService);readonly activity=inject(Activity);private api=inject(Api);
 readonly states=signal<Record<string,ProbeResult>>({});readonly testing=signal(false);readonly samples=signal<{service:string;port:string;duration:number}[]>([]);readonly sampleError=signal('');
 readonly probes:Probe[]=[
 {name:'Patient Service',id:'MS1',path:'patients',params:{size:1},allowed:this.auth.canReadPatients,description:'Dossiers et notifications'},
 {name:'Appointment Service',id:'MS2',path:'appointments/instance',allowed:this.auth.canAccessAppointments,instance:true,description:'Rendez-vous et médecins'},
 {name:'E-Prescription Service',id:'MS3',path:'prescriptions',params:{size:1,...(this.auth.isClinicalDoctor&&!this.auth.isAdministrator&&!this.auth.canAccessPharmacy?{doctorId:this.auth.subject}:{})},allowed:this.auth.canReadPrescriptions,description:'Ordonnances et statuts'},
 {name:'Pharmacy Service',id:'MS4',path:'medications/instance',allowed:this.auth.canAccessPharmacy,instance:true,description:'Stocks et délivrances'},
 {name:'Smart Service',id:'MS5',path:'smart/instance',allowed:this.auth.canAnalyze,instance:true,description:'Statistiques et analyses'}
 ];
 readonly allowed=computed(()=>this.probes.filter(p=>p.allowed));
 readonly successCount=computed(()=>this.activity.rows().filter(r=>r.ok).length);
 state(id:string){return this.states()[id]??{state:'idle'};}
 async test(p:Probe){if(!p.allowed)return;this.states.update(s=>({...s,[p.id]:{state:'checking'}}));const start=performance.now();try{const response=await this.api.get<Record<string,unknown>>(p.path,p.params??{});if(!response||typeof response!=='object'||(p.instance&&response['port']===undefined&&response['instancePort']===undefined)||(!p.instance&&!Array.isArray(response['content'])))throw Error('Contrat de réponse inattendu.');this.states.update(s=>({...s,[p.id]:{state:'ok',duration:Math.round(performance.now()-start),port:p.instance?String(response['port']??response['instancePort']):undefined,detail:'Réponse API obtenue'}}));}catch(e){this.states.update(s=>({...s,[p.id]:{state:'fail',duration:Math.round(performance.now()-start),detail:errorText(e)}}));}}
 async all(){if(this.testing())return;this.testing.set(true);await Promise.all(this.allowed().map(p=>this.test(p)));this.testing.set(false);}
 async balance(p:Probe){if(this.testing()||!p.allowed||!p.instance)return;this.testing.set(true);this.samples.set([]);this.sampleError.set('');try{for(let i=0;i<5;i++){const start=performance.now();const r=await this.api.get<Record<string,unknown>>(p.path);const port=r['port']??r['instancePort'];if(port===undefined)throw Error('Port non retourné par le service.');this.samples.update(xs=>[...xs,{service:p.id,port:String(port),duration:Math.round(performance.now()-start)}]);}}catch(e){this.sampleError.set(errorText(e));}finally{this.testing.set(false);}}
}
