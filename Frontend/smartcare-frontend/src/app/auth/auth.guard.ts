import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn) {
    auth.login(state.url);
    return false;
  }

  const permission = route.data['permission'] as 'canReadPrescriptions' | 'canReadPatients' | 'canAccessAppointments' | 'canAccessPharmacy' | 'canAnalyze' | 'isPatient' | 'canBook' | 'canAccessSupervision' | undefined;
  if (permission && !auth[permission]) return router.parseUrl('/');
  // a route can list the roles that may open it
  const roles: string[] | undefined = route.data['roles'];
  if (roles && !roles.some((role) => auth.hasRole(role, route.data['rolesClient']))) {
    return router.parseUrl(route.data['deniedRedirect'] ?? '/appointments');
  }
  return true;
};
