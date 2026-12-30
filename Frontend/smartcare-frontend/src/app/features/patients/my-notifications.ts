import { Component, inject, signal, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { Page, errorText } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
import { PatientApi, PatientEvent, eventName, eventTone } from './patient.api';

@Component({selector:'app-my-notifications',imports:[DatePipe,RouterLink,Icon],templateUrl:'./my-notifications.html'})
export class MyNotifications implements OnInit {
  private api=inject(PatientApi);
  private auth=inject(AuthService);
  readonly data=signal<Page<PatientEvent>|null>(null);
  readonly loading=signal(false);
  readonly error=signal('');
  readonly eventName=eventName;
  readonly eventTone=eventTone;
  page=0;
  ngOnInit(){void this.load();}
  async load(page=0){
    if(!this.auth.isPatient||this.loading())return;
    this.loading.set(true);this.error.set('');
    try{await this.api.myProfile();this.data.set(await this.api.myNotifications(page));this.page=page;}
    catch(e){this.data.set(null);this.error.set(errorText(e));}
    finally{this.loading.set(false);}
  }
}
