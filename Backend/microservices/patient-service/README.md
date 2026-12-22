# Patient Service

REST service for creating, listing, searching, updating and deleting patients.
It registers with Eureka as `patient-service` and exposes the patient API under
`/api/patients`.

## Run locally

From this directory, run `.\mvnw.cmd spring-boot:run`. The default configuration
uses MySQL at `localhost:3306/patient_db` and port `8081`; set `PATIENT_DB_URL`,
`PATIENT_DB_USERNAME`, and `PATIENT_DB_PASSWORD` for your local database. To run another instance, set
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
| `GET` | `/api/patients/{id}/notifications?page=0&size=20` | Paginated appointment event history for the patient |
| `PUT` | `/api/patients/{id}` | Replace a patient's editable fields |
| `DELETE` | `/api/patients/{id}` | Delete a patient |
| `GET` | `/api/patients/whoami` | Diagnostic endpoint showing the listening port |

Patient creation and update require first name, last name, birth date, gender,
and a unique national ID. Invalid input returns `400`, an unknown patient
returns `404`, and a duplicate national ID returns `409`.

## Appointment notifications (RabbitMQ)

`appointment-service` publishes JSON events to the durable `appointmentQueue`
when an appointment is created, rescheduled, confirmed, cancelled, or completed.
This service validates and stores each event in `patient_notifications`; the
`eventId` unique constraint makes redelivery idempotent. Notifications contain
the appointment ID, event type, appointment date/time, and patient ID only (no
medical reason). Failed deliveries are retried up to three times and then sent
to the durable `appointmentQueue.dlq` queue.

Use `GET /api/patients/{id}/notifications` to read a patient's history. The
endpoint uses the same pagination limits as the patient list (page >= 0, size
1-100) and returns the newest notification first. Both services must use the
same RabbitMQ server and be running for events to be consumed.

## MySQL configuration

The service uses MySQL by default. Create or provide a MySQL server, then set
the connection details before running:

```powershell
$env:PATIENT_DB_URL = "jdbc:mysql://localhost:3306/patient_db?createDatabaseIfNotExist=true&serverTimezone=UTC"
$env:PATIENT_DB_USERNAME = "root"
$env:PATIENT_DB_PASSWORD = "your-local-password"
.\mvnw.cmd spring-boot:run
```

Run the integration tests with `.\mvnw.cmd test`.
