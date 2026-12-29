export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  dateTime: string;
  status: 'SCHEDULED' | 'CONFIRMED' | 'CANCELLED' | 'DONE';
  reason: string | null;
}

export interface Doctor {
  id: string;
  firstName: string;
  lastName: string;
  specialty: string;
  email: string;
}

export interface Patient {
  id: number;
  firstName: string | null;
  lastName: string | null;
}

export type StatusAction = 'confirm' | 'complete' | 'cancel';

export interface NewAppointment {
  patientId: string;
  doctorId: string;
  dateTime: string;
  reason: string;
}

export interface Availability {
  free: string[];
  busy: string[];
}