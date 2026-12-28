const runtime = (window as Window & { smartcareConfig?: { keycloakUrl?: string } }).smartcareConfig;

export const config = {
  // Same-origin API: Angular dev proxy or Nginx forwards requests to the gateway.
  apiUrl: '',
  keycloak: {
    url: runtime?.keycloakUrl ?? 'http://localhost:9090',
    realm: 'SmartCare_Realm',
    clientId: 'smartcare-frontend',
  },
  rolesClient: 'appointment-service',
  pharmacyRolesClient: 'pharmacy-service',
};
