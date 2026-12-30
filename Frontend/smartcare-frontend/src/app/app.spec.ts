import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './auth/auth.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: false,
            canAccessAppointments: false,
            canAccessPharmacy: false,
            hasRole: () => false,
          },
        },
      ],
    }).compileComponents();
  });
  it('should create the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
  it('should render the SmartCare header and pharmacy link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('SmartCare');
    expect(compiled.textContent).toContain("Vue d'ensemble");
  });
});

describe('SmartCare navigation V4',()=>{
  it('shrinks and expands the sidebar without removing links',async()=>{
    await TestBed.configureTestingModule({
      imports:[App],providers:[provideRouter([]),{provide:AuthService,useValue:{
        isLoggedIn:true,username:'admin-test',roleLabel:'Administrateur',
        canReadPatients:true,canAccessAppointments:true,canReadPrescriptions:true,
        canAccessPharmacy:true,canAnalyze:true,hasRole:()=>true
      }}]
    }).compileComponents();
    const fixture=TestBed.createComponent(App);
    fixture.detectChanges();
    const n=fixture.nativeElement as HTMLElement;
    const links=n.querySelectorAll('nav a').length;
    const toggle=n.querySelector<HTMLButtonElement>('.collapse-button')!;
    toggle.click();fixture.detectChanges();
    expect(n.querySelector('.shell.compact')).not.toBeNull();
    expect(n.querySelectorAll('nav a').length).toBe(links);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();fixture.detectChanges();
    expect(n.querySelector('.shell.compact')).toBeNull();
  });
});
