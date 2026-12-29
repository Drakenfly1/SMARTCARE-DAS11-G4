import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { AppointmentForm } from './features/appointments/appointment-form/appointment-form';
import { AppointmentList } from './features/appointments/appointment-list/appointment-list';
import { Home } from './features/home/home';
import { PatientForm } from './features/patients/patient-form/patient-form';
import { PatientList } from './features/patients/patient-list/patient-list';
import { PatientNotifications } from './features/patients/patient-notifications/patient-notifications';
import { DoctorProfile } from './features/doctors/doctor-profile/doctor-profile';

export const routes: Routes = [
  { path: '', component: Home },
  {
    path: 'doctor/profile',
    component: DoctorProfile,
    canActivate: [authGuard],
    data: { roles: ['doctor'] },
  },
  {
    path: 'patients',
    component: PatientList,
    canActivate: [authGuard],
    data: { roles: ['admin', 'doctor'] },
  },
  {
    path: 'patients/me',
    component: PatientForm,
    canActivate: [authGuard],
    data: { roles: ['user'] },
  },
  {
    path: 'patients/new',
    component: PatientForm,
    canActivate: [authGuard],
    data: { roles: ['admin', 'user', 'doctor'] },
  },
  {
    path: 'patients/:id/edit',
    component: PatientForm,
    canActivate: [authGuard],
    data: { roles: ['admin', 'user', 'doctor'] },
  },
  {
    path: 'patients/:id/notifications',
    component: PatientNotifications,
    canActivate: [authGuard],
    data: { roles: ['admin', 'user', 'doctor'] },
  },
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