import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { AuthService } from './auth/auth.service';
import { Icon } from './shared/icon';

const sectionNames:Record<string,string>={
  '':'Vue d’ensemble',patients:'Patients','my-profile':'Mon profil','my-notifications':'Mes notifications',doctors:'Médecins',
  appointments:'Rendez-vous','appointments/new':'Nouveau rendez-vous',
  prescriptions:'Ordonnances',pharmacy:'Pharmacie',dispensations:'Délivrances',
  analytics:'Analyses',supervision:'Supervision API'
};

@Component({selector:'app-root',imports:[RouterOutlet,RouterLink,RouterLinkActive,Icon],templateUrl:'./app.html',styleUrl:'./app.css'})
export class App {
  protected readonly auth=inject(AuthService);
  private router=inject(Router);
  readonly drawer=signal(false);
  readonly compact=signal(false);
  readonly section=signal('Vue d’ensemble');
  readonly today=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  constructor(){
    this.router.events.subscribe(e=>{
      if(e instanceof NavigationEnd){
        this.drawer.set(false);
        const path=e.urlAfterRedirects.split(/[?#]/)[0].replace(/^\//,'');
        this.section.set(sectionNames[path]??'Espace hospitalier');
      }
    });
  }
}
