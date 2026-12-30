import { Component, OnDestroy, inject, signal, input, output, viewChild, ElementRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PatientApi, PatientProfile } from './patient.api';
import { errorText, Page } from '../../shared/api.service';
import { Icon } from '../../shared/icon';
let nextPickerId=0;
@Component({
  selector:'app-patient-picker',
  imports:[Icon,DatePipe],
  templateUrl:'./patient-picker.html',
  styleUrl:'./patient-picker.css'
})
export class PatientPicker implements OnDestroy {
  private api=inject(PatientApi);
  readonly uid='patient-search-'+(++nextPickerId);
  value=input(''); disabled=input(false); compact=input(false);
  valueChange=output<string>();
  readonly data=signal<Page<PatientProfile>|null>(null);
  readonly error=signal(''); readonly loading=signal(false); readonly opened=signal(false);
  readonly selected=signal<PatientProfile|null>(null); readonly active=signal(-1);
  readonly searchInput=viewChild<ElementRef<HTMLInputElement>>('searchInput');
  page=0; query=''; mode:'name'|'nationalId'|'id'='name'; private seq=0; private timer?:ReturnType<typeof setTimeout>;
  fullName(p:PatientProfile){return [p.firstName,p.lastName].filter(Boolean).join(' ')||'Dossier sans nom';}
  initials(p:PatientProfile){return [p.firstName,p.lastName].filter(Boolean).map(x=>x!.charAt(0).toUpperCase()).join('')||'P';}
  selectMode(mode:string){if(!['name','nationalId','id'].includes(mode))return;this.mode=mode as typeof this.mode;this.query='';this.search('');this.searchInput()?.nativeElement.focus();}
  open(){if(this.disabled())return;this.opened.set(true);if(!this.data()&&!this.loading())void this.load();}
  search(raw:string){this.query=raw;this.opened.set(true);this.active.set(-1);this.data.set(null);this.error.set('');this.loading.set(true);this.seq++;clearTimeout(this.timer);this.timer=setTimeout(()=>void this.load(),260);}
  async load(page=0){
    clearTimeout(this.timer);
    const n=++this.seq;this.loading.set(true);this.error.set('');this.active.set(-1);
    const q=this.query.trim().replace(/\s+/g,' ');
    try{
      let d:Page<PatientProfile>;
      if(this.mode==='id'&&q){if(!/^\d+$/.test(q)||!Number.isSafeInteger(Number(q)))throw Error('Saisissez un numéro de dossier valide.');
        const p=await this.api.get(Number(q));d={content:[p],page:0,number:0,size:1,totalElements:1,totalPages:1};
      }else d=await this.api.search(page,this.mode==='name'?q:'',this.mode==='nationalId'?q:'',8);
      if(n===this.seq){this.data.set(d);this.page=page;}
    }catch(e){if(n===this.seq){this.error.set(errorText(e));this.data.set(null);}}
    finally{if(n===this.seq)this.loading.set(false);}
  }
  choose(id:string){
    if(this.disabled())return;
    const p=this.data()?.content.find(x=>String(x.id)===id);
    if(id&&!p)return;
    this.selected.set(p??null);this.valueChange.emit(id);this.query='';this.close();
  }
  clear(){if(this.disabled())return;this.selected.set(null);this.valueChange.emit('');this.query='';this.data.set(null);this.opened.set(true);void this.load();queueMicrotask(()=>this.searchInput()?.nativeElement.focus());}
  close(){clearTimeout(this.timer);this.seq++;this.loading.set(false);this.opened.set(false);this.active.set(-1);}
  blur(e:FocusEvent,root:HTMLElement){if(!root.contains(e.relatedTarget as Node|null))this.close();}
  keyboard(e:KeyboardEvent){
    if(e.key==='Escape'){e.preventDefault();this.close();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!this.opened()){this.open();return;}const length=this.data()?.content.length??0;if(length){const i=this.active();this.active.set(e.key==='ArrowDown'?(i+1)%length:(i<=0?length-1:i-1));queueMicrotask(()=>document.getElementById(this.uid+'-option-'+this.active())?.scrollIntoView({block:'nearest'}));}}
    if(e.key==='Enter'){e.preventDefault();const p=this.data()?.content[this.active()];if(p)this.choose(String(p.id));else if(this.opened())void this.load();}
  }
  ngOnDestroy(){clearTimeout(this.timer);this.seq++;}
}
