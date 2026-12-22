import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { AppointmentList } from './features/appointments/appointment-list/appointment-list';
import { Home } from './features/home/home';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'appointments', component: AppointmentList, canActivate: [authGuard] },
  { path: '**', redirectTo: '' },
];