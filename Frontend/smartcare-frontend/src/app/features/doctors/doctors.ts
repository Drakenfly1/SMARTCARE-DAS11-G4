import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../../auth/auth.service';
import { Api, errorText, segment } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { Doctor } from '../appointments/appointment.models';
type DoctorInput=Omit<Doctor,'id'>;
@Component({selector:'app-doctors',imports:[FormsModule,Icon],templateUrl:'./doctors.html'})
export class Doctors implements OnInit{
 readonly auth=inject(AuthService);private api=inject(Api);
 readonly doctors=signal<Doctor[]>([]);readonly me=signal<Doctor|null>(null);readonly query=signal('');readonly error=signal('');readonly profileError=signal('');readonly message=signal('');readonly loading=signal(false);readonly busy=signal(false);readonly editing=signal(false);
 readonly filtered=computed(()=>{const q=this.query().toLowerCase().trim();return this.doctors().filter(d=>[d.firstName,d.lastName,d.specialty,d.email].join(' ').toLowerCase().includes(q));});
 input:DoctorInput={firstName:'',lastName:'',specialty:'',email:''};id:string|null=null;own=false;
 get admin(){return this.auth.hasRole('admin');}
 ngOnInit(){void this.load();}
 async load(){if(this.loading())return;this.loading.set(true);this.error.set('');this.profileError.set('');try{this.doctors.set(await this.api.list<Doctor>('doctors'));}catch(e){this.error.set(errorText(e));}if(this.auth.hasRole('doctor')){try{this.me.set(await this.api.get<Doctor>('doctors/me'));}catch(e){this.me.set(null);this.profileError.set('Profil médecin introuvable ou inaccessible. Vérifiez le lien avec l’adresse e-mail Keycloak. '+errorText(e));}}this.loading.set(false);}
 open(d?:Doctor,own=false){if(!this.admin&&(!own||!this.me()))return;this.own=own;this.id=d?.id??null;this.input=d?{firstName:d.firstName,lastName:d.lastName,specialty:d.specialty,email:d.email}:{firstName:'',lastName:'',specialty:'',email:''};this.editing.set(true);this.message.set('');}
 async save(f:NgForm){if(f.invalid||this.busy()||(!this.admin&&!this.own))return;this.busy.set(true);this.error.set('');try{const body={...this.input,email:this.input.email.trim().toLowerCase()};if(this.own)await this.api.put('doctors/me',{firstName:body.firstName,lastName:body.lastName,specialty:body.specialty});else if(this.id)await this.api.put('doctors/'+segment(this.id),body);else await this.api.post('doctors',body);this.editing.set(false);this.message.set('Profil enregistré.');await this.load();}catch(e){this.error.set(errorText(e,true));}finally{this.busy.set(false);}}
 async remove(d:Doctor){if(!this.admin||this.busy()||!confirm('Supprimer le profil de '+d.firstName+' '+d.lastName+' ?'))return;this.busy.set(true);try{await this.api.delete('doctors/'+segment(d.id));this.message.set('Profil supprimé.');await this.load();}catch(e){this.error.set(errorText(e,true));}finally{this.busy.set(false);}}
}
