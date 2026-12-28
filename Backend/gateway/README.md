# SmartCare - API Gateway

Point d'entrée unique du projet SmartCare (Smart Hospital). La Gateway reçoit toutes les requêtes HTTP du frontend et les route vers les microservices, en les localisant par leur nom dans Eureka.

Projet Maven autonome, à placer dans `Backend/api-gateway/`, **à côté** de `Backend/eureka-server/` et `Backend/microservices/`.

**Équipe : TuniTech (DAS11-G4)**

## Contenu

- Java 17, Spring Boot 3.5.6, Spring Cloud 2025.0.0
- Spring Cloud Gateway Server Web MVC (pas WebFlux)
- Eureka Client + Spring Cloud LoadBalancer (répartition Round Robin)
- Circuit Breaker Resilience4j avec réponse de repli (fallback)
- Spring Boot Actuator
- Deux profils : `dynamic` (par défaut, `lb://` vers Eureka) et `static` (URL et ports fixes)

## Architecture

| Élément | Valeur |
|---|---|
| Nom Spring | `smartcare-api-gateway` (SMARTCARE-API-GATEWAY dans Eureka) |
| Port | 8080 (variable `GATEWAY_PORT`) |
| Profil par défaut | `dynamic` (variable `GATEWAY_PROFILE`) |
| Eureka | `http://localhost:8761/eureka/` (variable `EUREKA_URL`) |
| Health | `http://localhost:8080/actuator/health` |

## Installation et démarrage (Windows PowerShell)

Depuis `smarthospital/Backend/api-gateway` :

```powershell
.\mvnw.cmd spring-boot:run
```

Le profil `dynamic` est actif par défaut. Pour le profil `static` :

```powershell
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=static'
```

Ou avec la variable d'environnement :

```powershell
$env:GATEWAY_PROFILE='static'
.\mvnw.cmd spring-boot:run
```

## Paramètres

- `GATEWAY_PORT` (8080)
- `GATEWAY_PROFILE` (`dynamic`)
- `EUREKA_URL` (`http://localhost:8761/eureka/`)
- Profil `static` : les URL des services sont définies dans `application-static.properties` (variables `*_SERVICE_URL`). Vérifier les ports avec les `application.properties` des microservices.
- Profil `dynamic` : adapter les URI `lb://...` aux valeurs réelles de `spring.application.name` des microservices.

## Routes (profil `dynamic`)

| Service | Chemins | Nom Eureka |
|---|---|---|
| Patient | `/api/patients/**` | `PATIENT-SERVICE` |
| Appointment | `/api/appointments/**` | `APPOINTMENT-SERVICE` |
| ePrescription | `/api/prescriptions/**` | `E-PRESCRIPTION-SERVICE` |
| Pharmacy | `/api/medications/**`, `/api/categories/**`, `/api/stocks/**`, `/api/stock-movements/**`, `/api/dispensations/**` | `PHARMACY-SERVICE` |
| Smart | `/api/smart/**` | `SMART-SERVICE` |

Les chemins d'origine sont conservés : aucun `StripPrefix` par défaut.

## Circuit Breaker (route Appointment)

La route `appointment-service` est protégée par un Circuit Breaker Resilience4j (`appointmentCB`) :

```properties
spring.cloud.gateway.server.webmvc.routes[1].filters[0].name=CircuitBreaker
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.id=appointmentCB
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.fallbackUri=forward:/fallback/appointments
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.statusCodes=500,502,503,504
```

| Paramètre | Valeur |
|---|---|
| sliding-window-size | 5 |
| minimum-number-of-calls | 3 |
| failure-rate-threshold | 50 % |
| wait-duration-in-open-state | 30 s |
| permitted-number-of-calls-in-half-open-state | 2 |

Si le service est indisponible, `FallbackController` répond sur `/fallback/appointments` :

```json
{"message": "Appointment service is temporarily unavailable", "degraded": true}
```

L'état du circuit est visible dans `http://localhost:8080/actuator/health`. Le circuit passe de CLOSED à OPEN après plusieurs échecs, puis en HALF_OPEN après 30 s, et revient à CLOSED après 2 appels réussis. Les captures du test sont dans le README de l'Appointment Service (Atelier 3).

## Ordre de démarrage

1. MongoDB (et les bases des autres services)
2. Keycloak (8089)
3. Eureka Server (8761)
4. Les microservices (Patient, Appointment, ePrescription, Pharmacy, Smart)
5. La Gateway (8080)

## Tests

1. Démarrer `eureka-server` sur le port 8761.
2. Démarrer les microservices avec leurs propres ports (vérifier leurs `application.properties`).
3. Démarrer la Gateway. Un service aval absent provoque une erreur (503 en dynamique, souvent 5xx en statique).
4. Tester `http://localhost:8080/actuator/health`.
5. Vérifier sur `http://localhost:8761` que les noms Eureka correspondent aux URI `lb://`.
6. Tester une route, par exemple `http://localhost:8080/api/appointments` (un jeton est exigé, voir ci-dessous).

## Sécurité

Keycloak (realm `SmartCare_Realm`, `http://localhost:8089`) fournit les jetons JWT. Pour l'instant, la vérification du jeton et des rôles est faite **par le microservice lui-même** : l'Appointment Service rejette les requêtes sans jeton valide (401) et applique les règles par rôle (403). La Gateway relaie l'en-tête `Authorization` vers le service.

La Gateway ne valide pas encore elle-même les jetons : ne pas l'exposer publiquement. Restent à faire : la validation du JWT à la Gateway, et la configuration CORS pour le frontend.

