import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('Pharmacy route guard', () => {
  const route = {
    data: {
      roles: ['pharmacien', 'responsable_pharmacie'],
      rolesClient: 'pharmacy-service',
      deniedRedirect: '/',
    },
  } as unknown as ActivatedRouteSnapshot;
  const state = { url: '/pharmacy' } as RouterStateSnapshot;
  let loggedIn = true;
  let assignedRoles: Record<string, string[]> = {};
  const login = vi.fn();
  beforeEach(() => {
    loggedIn = true;
    assignedRoles = {};
    login.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            get isLoggedIn() {
              return loggedIn;
            },
            hasRole: (role: string, client: string) =>
              assignedRoles[client]?.includes(role) ?? false,
            login,
          },
        },
      ],
    });
  });
  it('allows the pharmacy client role', () => {
    assignedRoles['pharmacy-service'] = ['pharmacien'];
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(true);
  });
  it('rejects a similarly named role belonging to another client', () => {
    assignedRoles['appointment-service'] = ['pharmacien', 'admin'];
    const result = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(result).toEqual(TestBed.inject(Router).parseUrl('/'));
  });
  it('starts authentication for anonymous users', () => {
    loggedIn = false;
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(false);
    expect(login).toHaveBeenCalledWith('/pharmacy');
  });
});
