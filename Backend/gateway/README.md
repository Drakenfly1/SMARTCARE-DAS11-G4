# SmartCare - API Gateway (Spring Boot)

Projet Maven autonome a placer dans `Backend/gateway/`, **a cote** de `Backend/eureka-server/` et `Backend/microservices/`.

## Contenu
- Java 17, Spring Boot 3.5.6, Spring Cloud 2025.0.0
- Spring Cloud Gateway Server Web MVC (pas WebFlux)
- Eureka Client + Spring Cloud LoadBalancer
- Deux profils : `static` (URL et ports), `dynamic` (`lb://` vers Eureka)
- OAuth2 Resource Server JWT Keycloak (Spring Security MVC)
- Circuit Breaker Resilience4j et fallbacks
- Actuator health : `http://localhost:8080/actuator/health`

## Installation et demarrage Windows PowerShell
Depuis `SMARTCARE-DAS11-G4/Backend/gateway` :

```powershell
.\mvnw.cmd spring-boot:run
```

Par defaut, le profil `dynamic` est actif. Pour le profil `static` :

```powershell
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=static'
```

Alternativement, sous PowerShell :

```powershell
$env:GATEWAY_PROFILE='static'
.\mvnw.cmd spring-boot:run
```

## Parametres
- `GATEWAY_PORT` (8080)
- `EUREKA_URL` (http://localhost:8761/eureka/)
- En mode static : `PATIENT_SERVICE_URL` (8081), `APPOINTMENT_SERVICE_URL` (8082), `EPRESCRIPTION_SERVICE_URL` (8083), `PHARMACY_SERVICE_URL` (8074), `SMART_SERVICE_URL` (8085)
- En mode dynamic : adapter les URI `lb://...` aux valeurs reelles de `spring.application.name` des microservices.

## Routes de depart a confirmer avec l'equipe

| Service | Chemins proposes | Nom Eureka propose |
|---|---|---|
| Patient | `/api/patients/**` | `PATIENT-SERVICE` |
| Appointment | `/api/appointments/**` | `APPOINTMENT-SERVICE` |
| ePrescription | `/api/prescriptions/**` | `E-PRESCRIPTION-SERVICE` |
| Pharmacy | `/api/medications/**`, `/api/categories/**`, `/api/stocks/**`, `/api/stock-movements/**`, `/api/dispensations/**` | `PHARMACY-SERVICE` |
| Smart | `/api/smart/**` | `SMART-SERVICE` |

Les chemins et ports ci-dessus sont une base d'integration, **pas** une confirmation des API des autres membres. Conserver les chemins d'origine : aucun StripPrefix par defaut.

## Tests
1. Demarrer `eureka-server` sur le port 8761.
2. Demarrer les microservices avec leurs propres ports (verifier leurs `application.properties`).
3. Demarrer la gateway. Un service aval absent peut provoquer une erreur (503 en dynamique, souvent 5xx en statique).
4. Tester `http://localhost:8080/actuator/health`.
5. Tester `http://localhost:8080/api/medications` sans token (401) puis avec un token Keycloak valide et un role Pharmacy (200).
6. Pour `dynamic`, verifier sur `http://localhost:8761` que les noms Eureka correspondent aux URI `lb://`.

## Securite et limites
La Gateway valide les JWT du realm `SmartCare_Realm` (issuer local par defaut sur 9090, variable `KEYCLOAK_ISSUER_URI`) et transmet le header Authorization aux services. Pharmacy valide aussi le JWT et applique ses roles. Voir le [guide des deux ateliers Keycloak](../keycloak/README.md). CORS frontend et la securite des autres microservices directs restent a traiter.

## Git
Creer ce dossier sous `Backend/` dans une branche de travail, puis commit/push via PR conformement aux protections de `main`. Les dossiers `target/` et `.idea/` sont exclus.
