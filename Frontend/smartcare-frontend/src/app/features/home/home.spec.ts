import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), { provide: AuthService, useValue: { isLoggedIn: false } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { Api, localDate } from '../../shared/api.service';
import { Appointment } from '../appointments/appointment.models';

describe('SmartCare dashboard — données et présentation V4', () => {
  const appointment=(id:string,status:Appointment['status'],offset:number):Appointment=>{
    const d=new Date();
    d.setDate(d.getDate()+offset);
    const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    return { id, status, dateTime:date+'T23:59:59',patientId:'patient-test',doctorId:'doctor-test',reason:'Consultation test' };
  };
  const appointments=[appointment('a','DONE',-1),appointment('b','CONFIRMED',0),appointment('c','SCHEDULED',2),appointment('d','CANCELLED',-10)];
  let fixture:ComponentFixture<Home>;
  let api:{page:ReturnType<typeof vi.fn>,list:ReturnType<typeof vi.fn>};
  beforeEach(async()=>{
    api={
      page:vi.fn(async(path:string)=>{
        if(path==='patients') throw Error('MS1 indisponible (test)');
        return {content:[],totalElements:5,size:1,totalPages:5};
      }),
      list:vi.fn(async()=>appointments)
    };
    await TestBed.configureTestingModule({
      imports:[Home],
      providers:[provideRouter([]),{provide:Api,useValue:api},
        {provide:AuthService,useValue:{
          isLoggedIn:true,username:'doctor-test',roleLabel:'Médecin',subject:'doctor-test',
          isClinicalDoctor:true,isAdministrator:false,canReadPatients:true,canAccessAppointments:true,
          canReadPrescriptions:true,canAccessPharmacy:false,canBook:false,hasRole:(r:string)=>r==='doctor'
        }}]
    }).compileComponents();
    fixture=TestBed.createComponent(Home);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });
  it('retains the actual role-filtered endpoints and isolates partial service failures',async()=>{
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(api.list).toHaveBeenCalledWith('appointments/my');
    expect(api.page).toHaveBeenCalledWith('prescriptions',{size:1,doctorId:'doctor-test'});
    expect(api.list).not.toHaveBeenCalledWith('stocks');
    expect(fixture.componentInstance.metrics().find(m=>m.label==='Patients')?.value).toBe('—');
    expect(fixture.componentInstance.metrics().find(m=>m.label==='Mes rendez-vous')?.value).toBe(4);
    expect(fixture.componentInstance.apptReady()).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.metric-link').length).toBe(3);
    expect(fixture.nativeElement.querySelector('.stock-panel')).toBeNull();
    expect(fixture.nativeElement.querySelector('.warning-banner').textContent).toContain('indisponible');
  });
  it('switches the chart from real status totals to seven calendar days without API mutations',async()=>{
    await fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.componentInstance.chartTotal()).toBe(4);
    expect(fixture.nativeElement.querySelectorAll('.bar-column').length).toBe(4);
    const btn=Array.from(fixture.nativeElement.querySelectorAll('.chart-switch button') as NodeListOf<HTMLButtonElement>).find(b=>b.textContent?.trim()==='7 jours')!;
    btn.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.chartMode()).toBe('week');
    expect(fixture.componentInstance.chartTotal()).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.bar-column').length).toBe(7);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.componentInstance.today).toBe(localDate());
  });
});
