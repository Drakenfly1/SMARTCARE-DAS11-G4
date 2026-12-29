import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { AuthService } from './auth/auth.service';
import { DoctorProfileService } from './features/doctors/doctor-profile.service';
import { PatientService } from './features/patients/patient.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(() => {
      const auth = inject(AuthService);
      const doctorProfiles = inject(DoctorProfileService);
      const patientProfiles = inject(PatientService);
      return auth.init().then(() => {
        if (auth.hasRole('doctor')) {
          doctorProfiles.getMine().subscribe({
            error: (error: Error) => console.error('Could not initialize doctor profile', error),
          });
        }
        if (auth.hasRole('user')) {
          patientProfiles.getMyProfile().subscribe({
            error: (error: Error) => console.error('Could not initialize patient profile', error),
          });
        }
      });
    }),
  ],
};