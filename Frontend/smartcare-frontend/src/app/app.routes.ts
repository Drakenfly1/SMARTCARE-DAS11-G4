import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { AppointmentForm } from './features/appointments/appointment-form/appointment-form';
import { AppointmentList } from './features/appointments/appointment-list/appointment-list';
import { config } from './config';
import { Home } from './features/home/home';

export const routes: Routes = [
  {
    path: '',
    component: Home,
  },
  {
    path: 'appointments',
    component: AppointmentList,
    canActivate: [authGuard],
    data: {
      roles: ['admin', 'user', 'doctor'],
      rolesClient: config.rolesClient,
      deniedRedirect: '/',
    },
  },
  {
    path: 'appointments/new',
    component: AppointmentForm,
    canActivate: [authGuard],
    data: {
      roles: ['admin', 'user'],
      rolesClient: config.rolesClient,
      deniedRedirect: '/',
    },
  },
  {
    path: 'pharmacy',
    canActivate: [authGuard],
    data: {
      roles: ['pharmacien', 'responsable_pharmacie'],
      rolesClient: config.pharmacyRolesClient,
      deniedRedirect: '/',
    },
    loadComponent: () =>
      import('./features/pharmacy/pharmacy').then((m) => m.Pharmacy),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
