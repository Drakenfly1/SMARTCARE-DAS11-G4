import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { AppointmentForm } from './features/appointments/appointment-form/appointment-form';
import { AppointmentList } from './features/appointments/appointment-list/appointment-list';
import { Home } from './features/home/home';
import { config } from './config';
export const routes:Routes=[
 {path:'',component:Home},
 {path:'appointments',component:AppointmentList,canActivate:[authGuard],data:{permission:'canAccessAppointments'}},
 {path:'appointments/new',component:AppointmentForm,canActivate:[authGuard],data:{permission:'canBook',deniedRedirect:'/appointments'}},
 {path:'doctors',canActivate:[authGuard],data:{permission:'canAccessAppointments'},loadComponent:()=>import('./features/doctors/doctors').then(m=>m.Doctors)},
 {path:'patients',canActivate:[authGuard],data:{permission:'canReadPatients'},loadComponent:()=>import('./features/patients/patients').then(m=>m.Patients)},
 {path:'my-profile',canActivate:[authGuard],data:{permission:'isPatient'},loadComponent:()=>import('./features/patients/my-profile').then(m=>m.MyProfile)},
 {path:'my-notifications',canActivate:[authGuard],data:{permission:'isPatient'},loadComponent:()=>import('./features/patients/my-notifications').then(m=>m.MyNotifications)},
 {path:'prescriptions',canActivate:[authGuard],data:{permission:'canReadPrescriptions'},loadComponent:()=>import('./features/prescriptions/prescriptions').then(m=>m.Prescriptions)},
 {path:'pharmacy',canActivate:[authGuard],data:{roles:['pharmacien','responsable_pharmacie'],rolesClient:config.pharmacyRolesClient,deniedRedirect:'/'},loadComponent:()=>import('./features/pharmacy/pharmacy').then(m=>m.Pharmacy)},
 {path:'dispensations',canActivate:[authGuard],data:{permission:'canAccessPharmacy'},loadComponent:()=>import('./features/prescriptions/dispensations').then(m=>m.Dispensations)},
 {path:'analytics',canActivate:[authGuard],data:{permission:'canAnalyze'},loadComponent:()=>import('./features/analytics/analytics').then(m=>m.Analytics)},
 {path:'supervision',canActivate:[authGuard],data:{permission:'canAccessSupervision'},loadComponent:()=>import('./features/supervision/supervision').then(m=>m.Supervision)},
 {path:'**',redirectTo:''}
];
