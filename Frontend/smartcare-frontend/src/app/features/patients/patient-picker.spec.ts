import { TestBed } from '@angular/core/testing';
import { PatientPicker } from './patient-picker';
import { PatientApi, blankPatient } from './patient.api';
const sample={...blankPatient(),id:6,firstName:'Daniel',lastName:'Test',birthDate:'2000-05-15',nationalId:'PAT-TEST-001',createdAt:'2026-12-29T10:00:00'};
describe('Patient search picker',()=>{
  it('searches the real API by full name, supports keyboard selection and returns only an actual ID',async()=>{
    const search=vi.fn(async()=>({content:[sample],page:0,number:0,size:8,totalElements:21,totalPages:3}));
    TestBed.configureTestingModule({imports:[PatientPicker],providers:[{provide:PatientApi,useValue:{search}}]});
    const fixture=TestBed.createComponent(PatientPicker);fixture.detectChanges();
    const picker=fixture.componentInstance;const selected=vi.fn();picker.valueChange.subscribe(selected);
    picker.query='Daniel Test';picker.open();await vi.waitFor(()=>expect(picker.data()?.totalElements).toBe(21));fixture.detectChanges();
    expect(search).toHaveBeenLastCalledWith(0,'Daniel Test','',8);
    expect(fixture.nativeElement.textContent).toContain('Daniel Test');
    picker.choose('999');expect(selected).not.toHaveBeenCalled();
    picker.active.set(0);picker.keyboard(new KeyboardEvent('keydown',{key:'Enter'}));
    expect(selected).toHaveBeenCalledWith('6');
    fixture.componentRef.setInput('value','6');fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Daniel Test');
    expect(fixture.nativeElement.textContent).toContain('Dossier #6');
  });
  it('does not display stale search responses',async()=>{
    let finish!: (v:any)=>void;
    const search=vi.fn().mockImplementationOnce(()=>new Promise(r=>finish=r)).mockResolvedValue({content:[],number:0,page:0,size:8,totalElements:0,totalPages:0});
    TestBed.configureTestingModule({imports:[PatientPicker],providers:[{provide:PatientApi,useValue:{search}}]});
    const fixture=TestBed.createComponent(PatientPicker);fixture.detectChanges();const p=fixture.componentInstance;
    const first=p.load();p.query='missing';await p.load();finish({content:[sample],totalElements:1,totalPages:1,size:8,number:0,page:0});await first;
    expect(p.data()?.content).toEqual([]);
  });
});
