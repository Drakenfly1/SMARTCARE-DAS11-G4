import { HttpErrorResponse } from '@angular/common/http';

export function describePatientError(error: Error): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error.message;
  }
  if (error.status === 0) {
    return 'The API gateway cannot be reached. Check that the backend services are running.';
  }
  if (error.status === 400) {
    return error.error?.detail ?? 'Some patient information is invalid. Check the form.';
  }
  if (error.status === 403) {
    return 'Your account is not allowed to perform this action.';
  }
  if (error.status === 404) {
    return 'This patient could not be found.';
  }
  if (error.status === 409) {
    return 'This national ID is already assigned to another patient, or the patient is referenced by an appointment.';
  }
  return `The request failed (error ${error.status}).`;
}
