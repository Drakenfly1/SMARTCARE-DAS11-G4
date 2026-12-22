export const config = {
  apiUrl: 'http://localhost:8080',
  keycloak: {
    url: 'http://localhost:8089',
    realm: 'SmartCare_Realm',
    clientId: 'smartcare-frontend',
  },
  // the client that holds the roles (admin, user, doctor)
  rolesClient: 'appointment-service',
};