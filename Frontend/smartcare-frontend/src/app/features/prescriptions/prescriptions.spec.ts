import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NgForm } from '@angular/forms';
import { Prescriptions } from './prescriptions';
import { AuthService } from '../../auth/auth.service';
import { Api } from '../../shared/api.service';
import { PatientApi } from '../patients/patient.api';
import { PrescriptionCatalog, PrescriptionMedication } from './prescription-catalog';
const med:PrescriptionMedication={id:'med-verified-id',name:'Catalogue test',reference:'REF-1',dosage:'500 mg',unit:'boîte',availableQuantity:2,expirationDate:'2099-01-01'};
describe('Prescription editor',()=>{
  it('loads the catalogue for a doctor without pharmacy privileges; sends the catalogue ID and never moves stock',async()=>{
    const api={page:vi.fn(async()=>({content:[],page:0,number:0,size:20,totalPages:0,totalElements:0})),post:vi.fn(async(_path:string,_data:unknown)=>({id:'draft-1'})),get:vi.fn(async()=>({id:'draft-1',doctorId:'doctor-sub',patientId:'6',items:[],status:'DRAFT'})),list:vi.fn(async()=>[])};
    const catalog={load:vi.fn(async()=>[med])};
    TestBed.configureTestingModule({imports:[Prescriptions],providers:[provideRouter([]),{provide:AuthService,useValue:{isClinicalDoctor:true,isAdministrator:false,canAccessPharmacy:false,canReadPatients:true,subject:'doctor-sub'}},{provide:Api,useValue:api},{provide:PrescriptionCatalog,useValue:catalog},{provide:PatientApi,useValue:{get:vi.fn(async()=>({id:6,firstName:'Patient',lastName:'Test'}))}}]});
    const f=TestBed.createComponent(Prescriptions);const c=f.componentInstance;
    await c.start();await vi.waitFor(()=>expect(c.catalogReady()).toBe(true));expect(catalog.load).toHaveBeenCalledOnce();
    c.form.patientId='6';c.chooseMedication(c.items[0],med);Object.assign(c.items[0],{dosage:'test',frequency:'test',quantity:3,durationDays:1});
    expect(c.stockWarning(c.items[0])).toContain('supérieure');expect(c.readyToSave).toBe(true);
    // Stock remains an advisory at this step; MS4 verifies/exits it later.
    await c.create({invalid:false} as NgForm);
    expect(api.post).toHaveBeenCalledTimes(1);expect(api.post.mock.calls[0][0]).toBe('prescriptions');
    expect(api.post.mock.calls[0][1]).toMatchObject({patientId:'6',items:[{medicationId:med.id,medicationName:med.name,quantity:3}]});
  });
  it('rejects a name/id not selected from the catalogue',async()=>{
    TestBed.configureTestingModule({imports:[Prescriptions],providers:[provideRouter([]),{provide:AuthService,useValue:{isClinicalDoctor:true}},{provide:Api,useValue:{}},{provide:PrescriptionCatalog,useValue:{load:async()=>[med]}},{provide:PatientApi,useValue:{}}]});
    const c=TestBed.createComponent(Prescriptions).componentInstance;await c.start();await vi.waitFor(()=>expect(c.catalogReady()).toBe(true));
    Object.assign(c.items[0],{medicationId:'other',medicationName:'wrong',dosage:'test',frequency:'test'});expect(c.validItem(c.items[0])).toBe(false);
  });
});
