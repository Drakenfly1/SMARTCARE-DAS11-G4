import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../auth/auth.service';
import { errorText, localDate } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { PatientApi, PatientProfile, blankPatient, patientInput, patientComplete } from './patient.api';

@Component({
  selector:'app-my-profile', imports:[FormsModule,RouterLink,DatePipe,Icon], templateUrl:'./my-profile.html'
})
export class MyProfile implements OnInit {
  private api=inject(PatientApi);
  private auth=inject(AuthService);
  readonly profile=signal<PatientProfile|null>(null);
  readonly loading=signal(false);
  readonly saving=signal(false);
  readonly error=signal('');
  readonly message=signal('');
  readonly today=localDate();
  readonly complete=patientComplete;
  input=blankPatient();
  ngOnInit(){void this.load();}
  async load(){
    if(!this.auth.isPatient||this.loading()||this.saving())return;
    this.loading.set(true);this.error.set('');this.message.set('');
    try{const p=await this.api.myProfile();this.profile.set(p);this.input=patientInput(p);}
    catch(e){this.profile.set(null);this.error.set(errorText(e));}
    finally{this.loading.set(false);}
  }
  reset(){const p=this.profile();if(p)this.input=patientInput(p);this.error.set('');this.message.set('');}
  async save(form:NgForm){
    if(!this.auth.isPatient||!this.profile()||this.saving()||form.invalid)return;
    if(!this.input.firstName.trim()||!this.input.lastName.trim()||!this.input.nationalId.trim()||this.input.birthDate>this.today){
      this.error.set('Vérifiez le nom, le prénom, la date de naissance et l’identifiant national.');return;
    }
    this.saving.set(true);this.error.set('');this.message.set('');
    try{
      const result=await this.api.updateMyProfile({...this.input,firstName:this.input.firstName.trim(),lastName:this.input.lastName.trim(),nationalId:this.input.nationalId.trim()});
      this.profile.set(result);this.input=patientInput(result);this.message.set('Votre profil a été enregistré.');
    }catch(e){this.error.set(errorText(e,true));}
    finally{this.saving.set(false);}
  }
}
