import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PatientOverview } from './patient-overview';
import { PatientApi, blankPatient } from './patient.api';
import { Api } from '../../shared/api.service';

describe('Patient dashboard',()=>{
  it('never loads the staff-wide list and filters inconsistent response IDs defensively',async()=>{
    const patients={myProfile:vi.fn(async()=>({id:6,createdAt:'2026-12-29T10:00:00',...blankPatient(),firstName:'Daniel'})),myNotifications:vi.fn(async()=>({content:[],totalElements:0,totalPages:0,size:5,number:0}))};
    const api={list:vi.fn(async()=>[{id:'own',patientId:'6',status:'CONFIRMED',dateTime:'2099-01-01T10:00:00'},{id:'other',patientId:'7',status:'CONFIRMED',dateTime:'2099-01-01T10:00:00'}])};
    await TestBed.configureTestingModule({imports:[PatientOverview],providers:[provideRouter([]),{provide:PatientApi,useValue:patients},{provide:Api,useValue:api}]}).compileComponents();
    const fixture=TestBed.createComponent(PatientOverview);fixture.detectChanges();await vi.waitFor(()=>expect(fixture.componentInstance.appointments()?.length).toBe(1));fixture.detectChanges();
    expect(api.list).toHaveBeenCalledExactlyOnceWith('appointments/me');
    expect(fixture.componentInstance.appointments()?.map(a=>a.id)).toEqual(['own']);
    expect(fixture.nativeElement.textContent).toContain('Mon espace patient');
    expect(fixture.nativeElement.textContent).toContain('À compléter');
  });
});
