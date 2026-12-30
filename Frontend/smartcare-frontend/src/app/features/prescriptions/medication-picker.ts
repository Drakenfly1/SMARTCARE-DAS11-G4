import { Component, computed, input, output, signal } from '@angular/core';
import { Icon } from '../../shared/icon';
import { PrescriptionMedication, filterMedications, expiredMedication } from './prescription-catalog';
let serial=0;
@Component({selector:'app-medication-picker',imports:[Icon],templateUrl:'./medication-picker.html',styleUrl:'./medication-picker.css'})
export class MedicationPicker{
  readonly uid='medication-'+(++serial);
  medications=input<PrescriptionMedication[]>([]);value=input('');disabled=input(false);loading=input(false);
  selection=output<PrescriptionMedication|null>();
  query=signal('');opened=signal(false);active=signal(-1);
  selected=computed(()=>this.medications().find(m=>m.id===this.value()));
  results=computed(()=>filterMedications(this.medications(),this.query()));
  expired=expiredMedication;
  type(s:string){this.query.set(s);this.opened.set(true);this.active.set(-1);}
  open(){if(!this.disabled()&&!this.loading())this.opened.set(true);}
  close(){this.opened.set(false);this.active.set(-1);}
  choose(m:PrescriptionMedication){if(this.disabled()||this.loading()||this.expired(m)||!this.medications().some(x=>x.id===m.id))return;this.selection.emit(m);this.query.set('');this.close();}
  reset(){if(!this.disabled()){this.selection.emit(null);this.query.set('');this.open();}}
  blur(e:FocusEvent,root:HTMLElement){if(!root.contains(e.relatedTarget as Node|null))this.close();}
  keyboard(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();this.close();return;}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!this.opened()){this.open();return;}const n=this.results().length;if(n){const a=this.active();this.active.set(e.key==='ArrowDown'?(a+1)%n:(a<=0?n-1:a-1));queueMicrotask(()=>document.getElementById(this.uid+'-opt-'+this.active())?.scrollIntoView({block:'nearest'}));}}if(e.key==='Enter'){e.preventDefault();const m=this.results()[this.active()];if(m&&this.opened())this.choose(m);else this.open();}}
}
