import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { PatientApi, blankPatient, patientComplete, patientInput, PatientProfile } from './patient.api';
import { firstValueFrom } from 'rxjs';
import { AppointmentService } from '../appointments/appointment.service';

const example:PatientProfile={...blankPatient(),id:6,firstName:'Daniel',lastName:'Test',birthDate:'2000-05-15',gender:'MALE',nationalId:'PAT-TEST-001',createdAt:'2026-12-29T10:00:00'};
describe('MS1 profile and personal routes',()=>{
  beforeEach(()=>TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(()=>TestBed.inject(HttpTestingController).verify());
  it('loads and updates the current profile without transmitting an arbitrary ID',async()=>{
    const api=TestBed.inject(PatientApi);
    const load=api.myProfile();
    TestBed.inject(HttpTestingController).expectOne('/api/patients/me').flush(example);
    expect((await load).id).toBe(6);
    const input=patientInput(example), save=api.updateMyProfile(input);
    const request=TestBed.inject(HttpTestingController).expectOne('/api/patients/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.id).toBeUndefined();
    request.flush(example);
    expect((await save).id).toBe(6);
  });
  it('handles a new incomplete profile without substituting invented demographic values',()=>{
    const incomplete={...example,birthDate:null,gender:null,nationalId:null};
    expect(patientComplete(incomplete)).toBe(false);
    expect(patientInput(incomplete).gender).toBe('');
    expect(patientComplete(example)).toBe(true);
  });
  it('uses the dedicated personal notification endpoint and its nested pagination',async()=>{
    const result=TestBed.inject(PatientApi).myNotifications(1);
    const req=TestBed.inject(HttpTestingController).expectOne('/api/patients/me/notifications?page=1&size=20');
    req.flush({content:[],page:{number:1,size:20,totalElements:25,totalPages:2}});
    expect((await result).number).toBe(1);
  });
  it('books through /appointments/me without a caller-controlled patient id',async()=>{
    const data={doctorId:'doctor-1',dateTime:'2026-12-30T10:00:00',reason:'Test integration'};
    const pending=firstValueFrom(TestBed.inject(AppointmentService).createForMe(data));
    const req=TestBed.inject(HttpTestingController).expectOne('/api/appointments/me');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(data);
    expect(req.request.body.patientId).toBeUndefined();
    req.flush({id:'appointment-1',patientId:'6'});
    await pending;
  });
  it('uses the server-side personal appointment route, never the global list',async()=>{
    const pending=firstValueFrom(TestBed.inject(AppointmentService).getPatientMine());
    TestBed.inject(HttpTestingController).expectOne('/api/appointments/me').flush([]);
    expect(await pending).toEqual([]);
  });
});
