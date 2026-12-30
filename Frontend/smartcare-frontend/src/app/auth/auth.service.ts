import { Injectable } from '@angular/core';
import Keycloak from 'keycloak-js';
import { config } from '../config';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak = new Keycloak(config.keycloak);

  async init(): Promise<void> {
    try {
      await this.keycloak.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
      });
    } catch (error) {
      console.error('Keycloak is not reachable', error);
    }
  }

  get isLoggedIn(): boolean {
    return this.keycloak.authenticated === true;
  }

  get username(): string {
    return this.keycloak.tokenParsed?.['preferred_username'] ?? '';
  }

  get subject(): string { return this.keycloak.subject ?? ''; }
  get realmRoles(): string[] {
    return (this.keycloak.realmAccess?.roles ?? []).map(r => r.toUpperCase());
  }
  get isAdministrator(): boolean { return this.hasRole('admin') || this.realmRoles.includes('ADMIN'); }
  get isClinicalDoctor(): boolean { return this.realmRoles.some(r => ['DOCTOR','MEDECIN'].includes(r)); }
  get canReadPrescriptions(): boolean { return this.realmRoles.some(r => ['DOCTOR','MEDECIN','PHARMACIEN','ADMIN'].includes(r)); }
  get canManagePatients(): boolean { return this.hasRole('admin'); }
  get canReadPatients(): boolean { return this.canManagePatients || this.hasRole('doctor'); }
  get isPatient(): boolean { return this.hasRole('user') && !this.isAdministrator && !this.hasRole('doctor') && !this.isClinicalDoctor && !this.canAccessPharmacy; }
  get canAccessSupervision(): boolean { return this.isLoggedIn && !this.isPatient; }
  get canBook(): boolean { return this.hasRole('admin') || this.isPatient; }
  get canAnalyze(): boolean { return this.isAdministrator || this.canManagePharmacy; }
  get roleLabel(): string {
    return this.canManagePharmacy ? 'Responsable pharmacie' : this.canAccessPharmacy ? 'Pharmacien' : this.isAdministrator ? 'Administrateur' : this.isClinicalDoctor || this.hasRole('doctor') ? 'Médecin' : this.isPatient ? 'Patient' : 'Utilisateur';
  }
  get roles(): string[] {
    return this.keycloak.resourceAccess?.[config.rolesClient]?.roles ?? [];
  }

  rolesFor(client: string): string[] {
    return this.keycloak.resourceAccess?.[client]?.roles ?? [];
  }

  hasRole(role: string, client = config.rolesClient): boolean {
    return this.rolesFor(client).includes(role);
  }

  get pharmacyRoles(): string[] {
    return this.rolesFor(config.pharmacyRolesClient);
  }

  get canManagePharmacy(): boolean {
    return this.hasRole('responsable_pharmacie', config.pharmacyRolesClient);
  }

  get canAccessPharmacy(): boolean {
    return this.canManagePharmacy || this.hasRole('pharmacien', config.pharmacyRolesClient);
  }

  get canAccessAppointments(): boolean {
    return ['admin', 'user', 'doctor'].some((role) => this.hasRole(role));
  }

  login(path = '/'): Promise<void> {
    return this.keycloak.login({ redirectUri: window.location.origin + path });
  }

  register(): Promise<void> {
    return this.keycloak.register({ redirectUri: window.location.origin + '/' });
  }

  logout(): Promise<void> {
    return this.keycloak.logout({ redirectUri: window.location.origin + '/' });
  }

  // returns a valid token, renewing it if it expires in less than 30 seconds
  async getToken(): Promise<string | undefined> {
    if (!this.isLoggedIn) {
      return undefined;
    }
    try {
      await this.keycloak.updateToken(30);
    } catch {
      this.keycloak.clearToken();
      await this.login(window.location.pathname);
      return undefined;
    }
    return this.keycloak.token;
  }
}
