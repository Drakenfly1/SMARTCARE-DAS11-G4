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

  get roles(): string[] {
    return this.keycloak.resourceAccess?.[config.rolesClient]?.roles ?? [];
  }

  hasRole(role: string): boolean {
    return this.roles.includes(role);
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
      await this.login(window.location.pathname);
    }
    return this.keycloak.token;
  }
}