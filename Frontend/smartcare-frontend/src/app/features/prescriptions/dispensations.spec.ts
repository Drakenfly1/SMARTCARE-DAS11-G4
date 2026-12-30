import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { Api } from '../../shared/api.service';
import { Dispensations } from './dispensations';
import { Prescription } from './prescription.models';
import { Stock } from '../pharmacy/pharmacy.models';
describe('Dispensation controls',()=>{
  const id='79873b10-e118-40b2-b346-bfffb5216b5a';
  beforeEach(()=>TestBed.configureTestingModule({imports:[Dispensations],providers:[provideRouter([]),{provide:AuthService,useValue:{canAccessPharmacy:true,canReadPrescriptions:true}},{provide:Api,useValue:{post:vi.fn()}}]}));
  it('requires verification, complete stock data, enough aggregated stock and an issued prescription',()=>{
    const c=TestBed.createComponent(Dispensations).componentInstance;
    c.id.set(id);
    expect(c.canDispense()).toBe(false);
    c.verification.set({prescriptionId:id,reference:'TEST',status:'ISSUED',validUntil:'2027-01-04',issuedAndNotExpired:true});c.checkComplete.set(true);
    c.prescription.set({id,status:'ISSUED',items:[{medicationId:'m1',quantity:3},{medicationId:'m1',quantity:3}]} as Prescription);
    expect(c.canDispense()).toBe(false);
    c.stockReady.set(true);c.stocks.set([{medicationId:'m1',quantity:5}] as Stock[]);
    expect(c.stockInsufficient()).toBe(true);expect(c.canDispense()).toBe(false);
    c.stocks.set([{medicationId:'m1',quantity:6}] as Stock[]);
    expect(c.canDispense()).toBe(true);
    c.setId('another');
    expect(c.canDispense()).toBe(false);
  });
  it('never enables repeat delivery once the existing dispensation is found',()=>{
    const c=TestBed.createComponent(Dispensations).componentInstance;
    c.id.set(id);c.checkComplete.set(true);c.stockReady.set(true);
    c.verification.set({prescriptionId:id,reference:'TEST',status:'ISSUED',validUntil:'2027-01-04',issuedAndNotExpired:true});
    c.prescription.set({id,status:'ISSUED',items:[{medicationId:'m1',quantity:1}]} as Prescription);
    c.stocks.set([{medicationId:'m1',quantity:10}] as Stock[]);
    c.selected.set({prescriptionId:id,reference:'TEST',status:'DISPENSED_LOCALLY',performedBy:'test',dispensedAt:'',items:[],publicationStatus:'PENDING',publishedAt:null});
    expect(c.canDispense()).toBe(false);
    void c.dispense();
    expect(TestBed.inject(Api).post).not.toHaveBeenCalled();
  });
});
