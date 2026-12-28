import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { AppointmentForm } from './features/appointments/appointment-form/appointment-form';
import { AppointmentList } from './features/appointments/appointment-list/appointment-list';
import { Home } from './features/home/home';

export const routes: Routes = [
  { path: '', component: Home },
  {
    path: 'appointments',
    component: AppointmentList,
    canActivate: [authGuard],
    data: { roles: ['admin', 'user', 'doctor'] },
  },
  {
    path: 'appointments/new',
    component: AppointmentForm,
    canActivate: [authGuard],
    data: { roles: ['admin', 'user'] },
  },
  { path: '**', redirectTo: '' },
];