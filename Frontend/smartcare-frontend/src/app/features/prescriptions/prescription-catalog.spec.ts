import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting,HttpTestingController } from '@angular/common/http/testing';
import { PrescriptionCatalog, filterMedications, PrescriptionMedication } from './prescription-catalog';
import { MedicationPicker } from './medication-picker';
const sample:PrescriptionMedication={id:'med-1',name:'Médicament fictif',reference:'CAT-01',dosage:'500 mg',unit:'boîte',availableQuantity:12,expirationDate:'2099-01-01'};
describe('Prescriber catalogue',()=>{
 it('reads the restricted catalogue and retains the exact medication ID and stock',async()=>{
   TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
   const pending=TestBed.inject(PrescriptionCatalog).load();
   const req=TestBed.inject(HttpTestingController).expectOne('/api/medications/prescription-catalog');
   expect(req.request.method).toBe('GET');req.flush([sample]);expect(await pending).toEqual([sample]);
   TestBed.inject(HttpTestingController).verify();
 });
 it('supports accent-insensitive search with name, dosage and reference',()=>{
   expect(filterMedications([sample],'medicament 500 cat-01')).toEqual([sample]);
   expect(filterMedications([sample],'999')).toEqual([]);
 });
 it('only emits a genuine catalogue selection and rejects expired items',()=>{
   TestBed.configureTestingModule({imports:[MedicationPicker]});const f=TestBed.createComponent(MedicationPicker);
   const expired={...sample,id:'expired',expirationDate:'2000-01-01'};
   f.componentRef.setInput('medications',[sample,expired]);f.detectChanges();
   const p=f.componentInstance,selected=vi.fn();p.selection.subscribe(selected);
   p.choose({...sample,id:'invented'});p.choose(expired);expect(selected).not.toHaveBeenCalled();
   p.choose(sample);expect(selected).toHaveBeenCalledWith(sample);
 });
});
