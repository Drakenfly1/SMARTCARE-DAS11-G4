import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { Pharmacy } from './pharmacy';
import { PharmacyService } from './pharmacy.service';

describe('Pharmacy roles and views', () => {
  let manager: boolean;
  const auth = {
    get canManagePharmacy() {
      return manager;
    },
    canAccessPharmacy: true,
    username: 'amine',
  };
  const service = {
    medications: vi.fn(() => of([{ id: 'm1', name: 'Example', reference: 'MED-TEST', price: 2 }])),
    categories: vi.fn(() => of([])),
    stocks: vi.fn(() => of([{ id: 's1', medicationId: 'm1', quantity: 3, minimumQuantity: 1 }])),
    movements: vi.fn(() => of([])),
  };

  beforeEach(() => {
    manager = false;
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [Pharmacy],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: PharmacyService, useValue: service },
      ],
    });
  });

  it('shows medications but does not fetch categories or offer catalog writes to a pharmacist', async () => {
    const fixture = TestBed.createComponent(Pharmacy);
    fixture.detectChanges();
    await fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Example');
    expect(text).not.toContain('Add medication');
    expect(text).not.toContain('Stock alerts');
    expect(service.categories).not.toHaveBeenCalled();
    fixture.componentInstance.selectTab('categories');
    expect(fixture.componentInstance.tab()).toBe('medications');
  });

  it('allows pharmacists to open a stock movement editor', async () => {
    const fixture = TestBed.createComponent(Pharmacy);
    fixture.detectChanges();
    await fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.selectTab('stocks');
    fixture.detectChanges();
    await fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Entry');
    expect(fixture.nativeElement.textContent).not.toContain('Create stock');
    fixture.componentInstance.openMovement(fixture.componentInstance.stocks()[0], 'entry');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Operator: amine');
  });

  it('enables manager catalog and alerts controls', async () => {
    manager = true;
    const fixture = TestBed.createComponent(Pharmacy);
    fixture.detectChanges();
    await fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Add medication');
    expect(fixture.nativeElement.textContent).toContain('Stock alerts');
    expect(service.categories).toHaveBeenCalled();
  });
});
