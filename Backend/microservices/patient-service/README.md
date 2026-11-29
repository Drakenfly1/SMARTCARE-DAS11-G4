# Patient Service

REST service for creating, listing, searching, updating and deleting patients.
It registers with Eureka as `patient-service` and exposes the patient API under
`/api/patients`.

## Run locally

From this directory, run `.\mvnw.cmd spring-boot:run`. The default configuration
uses the local H2 database and port `8081`. To run another instance, set
`$env:SERVER_PORT = "8091"` in PowerShell before starting it.

The Eureka server is expected at `http://localhost:8761/eureka/` by default.
Change `EUREKA_URL` if it is running elsewhere.

## API

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/patients` | Create a patient; returns `201` and a `Location` header |
| `GET` | `/api/patients?page=0&size=20` | Paginated patient list |
| `GET` | `/api/patients/search?name=ali&nationalId=TN` | Search by first/last name and/or national ID |
| `GET` | `/api/patients/{id}` | Get one patient |
| `PUT` | `/api/patients/{id}` | Replace a patient's editable fields |
| `DELETE` | `/api/patients/{id}` | Delete a patient |
| `GET` | `/api/patients/whoami` | Diagnostic endpoint showing the listening port |

Patient creation and update require first name, last name, birth date, gender,
and a unique national ID. Invalid input returns `400`, an unknown patient
returns `404`, and a duplicate national ID returns `409`.

## MySQL profile

The `mysql` profile uses MySQL instead of the default local H2 database. Create
or provide a MySQL server, then set the profile and credentials before running:

```powershell
$env:SPRING_PROFILES_ACTIVE = "mysql"
$env:PATIENT_DB_URL = "jdbc:mysql://localhost:3306/patient_db?createDatabaseIfNotExist=true&serverTimezone=UTC"
$env:PATIENT_DB_USERNAME = "root"
$env:PATIENT_DB_PASSWORD = "your-local-password"
.\mvnw.cmd spring-boot:run
```

Run the integration tests with `.\mvnw.cmd test`.
