import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Api } from './api.service';
import { safeRoute, serviceOf } from './activity';

describe('Gateway API', () => {
  beforeEach(()=>TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(()=>TestBed.inject(HttpTestingController).verify());
  it('preserves pagination and status filters',async()=>{
    const result=TestBed.inject(Api).page('prescriptions',{page:0,size:20,status:'ISSUED'});
    const req=TestBed.inject(HttpTestingController).expectOne('/api/prescriptions?page=0&size=20&status=ISSUED');
    req.flush({content:[],page:0,size:20,totalPages:0,totalElements:0});
    expect((await result).totalElements).toBe(0);
  });
  it('normalizes the nested Spring Data MS1 page and preserves counts and index',async()=>{
    const result=TestBed.inject(Api).page('patients',{page:1,size:20});
    TestBed.inject(HttpTestingController).expectOne('/api/patients?page=1&size=20').flush({content:[{id:6}],page:{size:20,number:1,totalElements:21,totalPages:2}});
    expect(await result).toEqual({content:[{id:6}],page:1,number:1,size:20,totalElements:21,totalPages:2});
  });
  it('rejects malformed pagination instead of showing a false zero total',async()=>{
    const result=TestBed.inject(Api).page('patients');
    TestBed.inject(HttpTestingController).expectOne('/api/patients').flush({content:[],page:{number:0}});
    await expect(result).rejects.toThrow('page valide');
  });
  it('rejects a successful HTTP response containing a degraded gateway fallback',async()=>{
    const result=TestBed.inject(Api).list('stocks');
    TestBed.inject(HttpTestingController).expectOne('/api/stocks').flush({degraded:true});
    await expect(result).rejects.toThrow('repli');
  });
  it('redacts identifiers and search values from the monitoring view',()=>{
    const route=safeRoute('/api/patients/123/notifications?name=Sensitive');
    expect(route).toBe('/api/patients/:id/notifications');
    expect(serviceOf(route)).toBe('MS1 · Patients');
  });
});
