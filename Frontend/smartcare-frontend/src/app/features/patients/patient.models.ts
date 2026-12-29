export type Gender = 'MALE' | 'FEMALE';

export interface Patient {
  id: number;
  firstName: string | null;
  lastName: string | null;
  birthDate: string | null;
  gender: Gender | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  nationalId: string | null;
  insuranceProvider: string | null;
  insurancePolicyNumber: string | null;
  createdAt: string;
}

export interface PatientRequest {
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: Gender;
  phone: string | null;
  email: string | null;
  address: string | null;
  nationalId: string;
  insuranceProvider: string | null;
  insurancePolicyNumber: string | null;
}

export interface PatientNotification {
  id: number;
  eventId: string;
  type:
    | 'APPOINTMENT_CREATED'
    | 'APPOINTMENT_RESCHEDULED'
    | 'APPOINTMENT_CONFIRMED'
    | 'APPOINTMENT_CANCELLED'
    | 'APPOINTMENT_COMPLETED';
  appointmentId: string;
  appointmentDateTime: string;
  receivedAt: string;
}

export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
