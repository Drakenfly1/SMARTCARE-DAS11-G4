# SmartcareFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.31.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Patient management

The **Patients** page uses the patient-service REST API through the gateway at
`http://localhost:8090/api/patients` in local development (`http://localhost:8080` in Docker). It supports paginated listing, name or national-ID search,
patient registration and editing, deletion, and appointment-event notifications. Requests to the
gateway include the Keycloak access token.

The first time a Keycloak account with the `doctor` role opens the app, its doctor profile is
created in MongoDB from the token's email and name claims. The doctor can complete their specialty
from **My profile**. The first time an account with the client role `user` opens the app, a patient
profile is created in MySQL and linked to its Keycloak subject. Since Keycloak does not provide
medical details, the profile initially has no birth date, gender, or national ID. The patient must
complete these required details from **My profile** so the patient record is complete.

For local development, start the backend dependencies without the Docker frontend container (which
also binds port 4200):

```powershell
cd ..\..\Backend
docker compose up -d keycloak mysql rabbitmq mongo eureka-server config-server patient-service appointment-service gateway
cd ..\Frontend\smartcare-frontend
npm start
```

Sign in with a Keycloak account that has one of the roles authorized by the gateway (`admin`,
`user`, or `doctor`), then select **Patients** in the navigation.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
