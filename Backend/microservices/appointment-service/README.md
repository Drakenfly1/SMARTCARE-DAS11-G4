# Appointment Service
 
Microservice 2 du projet SmartCare, responsable de la gestion des rendez-vous médicaux.
 
**Équipe : TuniTech (DAS11-G4)**
- Lyna Moujahed
- Mouhamed Ayoub Hajri
- Ayoub Maatoug
- Tenkwa Njanda P
 
# Objectif
 
Développer le microservice de gestion des rendez-vous médicaux pour Smart Hospital.
 
# Fonctionnalités
 
- [x] Ajouter un rendez-vous
- [x] Afficher la liste des rendez-vous
- [x] Rechercher un rendez-vous
- [x] Modifier un rendez-vous
- [x] Annuler un rendez-vous
- [x] Vérifier la disponibilité des médecins
- [x] Associer un rendez-vous à un patient et à un médecin
- [x] Gérer les statuts des rendez-vous
- [x] Créer les API REST
- [x] Configurer la base de données
- [x] Tester les endpoints
- [x] Centraliser la configuration (Config Server)
- [x] Rafraîchir la configuration de toutes les instances (Spring Cloud Bus)
 
# Sommaire
 
1. [Architecture et technologies](#architecture-et-technologies)
2. [Modèle de données](#modèle-de-données)
3. [API REST et rôles](#api-rest-et-rôles)
4. [Règles métier](#règles-métier)
5. [Communication avec les autres services (OpenFeign et RabbitMQ)](#communication-avec-les-autres-services)
6. [Scénarios de test](#scénarios-de-test)
7. [Atelier 1 : Serveur Eureka](#atelier-1--serveur-eureka)
8. [Atelier 2 : Observabilité avec Actuator](#atelier-2--observabilité-avec-spring-boot-actuator)
9. [Atelier 3 : API Gateway et Circuit Breaker](#atelier-3--api-gateway-configuration-dynamique-et-circuit-breaker)
10. [Atelier 4 : Sécurité avec Keycloak](#atelier-4--sécuriser-le-microservice-avec-keycloak)
11. [Atelier 5 : Docker](#atelier-5--dockeriser-le-microservice)
12. [Atelier 6 : Configuration centralisée (Config Server)](#atelier-6--configuration-centralisée-avec-spring-cloud-config)
13. [Atelier 7 : Spring Cloud Bus (bonus)](#atelier-7--spring-cloud-bus-bonus)
14. [Ordre de démarrage](#ordre-de-démarrage)
 
---
 
# Architecture et technologies
 
| Élément | Valeur |
|---|---|
| Langage / framework | Java 17, Spring Boot 3.5.6, Spring Cloud 2025.0.0 |
| Base de données | MongoDB, base `appointment_db` (collections `appointments` et `doctors`) |
| Port | 8085 |
| Nom dans Eureka | `APPOINTMENT-SERVICE` |
| Appel synchrone | OpenFeign vers `patient-service` (port 8081, MySQL) |
| Appel asynchrone | RabbitMQ, file `appointmentQueue` |
| Sécurité | Keycloak (OAuth 2.0 / OpenID Connect), service en *resource server* |
| Point d'entrée | API Gateway, port 8080 |
| Configuration | Spring Cloud Config : Config Server (port 8888), dépôt GitHub `smartcare-config` |
| Rafraîchissement à chaud | `/actuator/refresh` (une instance), `/actuator/busrefresh` (toutes les instances, Spring Cloud Bus) |
 
Le service possède ses propres données : les rendez-vous et les médecins. Le **patient** n'est pas stocké ici : le rendez-vous ne garde que son `patientId`, et l'existence du patient est vérifiée auprès de `patient-service`.
 
> Depuis l'atelier 6, le `application.properties` local ne contient plus que le nom du service et l'adresse du Config Server. Les propriétés montrées dans les ateliers 1 à 5 sont maintenant dans le dépôt de configuration `smartcare-config`, qui les fournit au service au démarrage.
 
### Structure du code
 
```
com.smartcare.appointmentservicemangodb
├── client        PatientClient (Feign), PatientDto
├── config        SecurityConfig, FeignAuthConfig, RabbitMQConfig
├── controller    AppointmentController, DoctorController
├── exception     RemoteErrorHandler
├── model         Appointment, Doctor
├── producer      AppointmentProducer (RabbitMQ, préfixe configurable)
└── repository    AppointmentRepository, DoctorRepository
```
 
---
 
# Modèle de données
 
```mermaid
classDiagram
    class Doctor {
        +String id
        +String firstName
        +String lastName
        +String specialty
        +String email
    }
    class Appointment {
        +String id
        +String patientId
        +String doctorId
        +LocalDateTime dateTime
        +String status
        +String reason
    }
    class Patient {
        +Long id
    }
    Doctor "1" --> "0..*" Appointment : reçoit
    Appointment "0..*" ..> "1" Patient : patientId (référence, patient-service)
```
 
- `Doctor.email` est **unique** et stocké en minuscules : c'est le lien entre le compte Keycloak d'un médecin et son profil.
- `Appointment.status` prend les valeurs `SCHEDULED`, `CONFIRMED`, `DONE`, `CANCELLED`.
- `Appointment.patientId` est une référence vers `patient-service` (pas de jointure entre bases).
 
### Index MongoDB
 
| Collection | Index | Rôle |
|---|---|---|
| `appointments` | `doctor_slot` : `{doctorId: 1, dateTime: 1}`, **unique et partiel** (`status` ∈ `SCHEDULED`, `CONFIRMED`) | Un médecin ne peut pas avoir deux rendez-vous actifs au même moment, même si deux requêtes arrivent en même temps. Un rendez-vous annulé libère son créneau |
| `doctors` | `email`, unique | Un seul médecin par adresse e-mail |
 
```java
@CompoundIndex(name = "doctor_slot", def = "{'doctorId': 1, 'dateTime': 1}", unique = true,
        partialFilter = "{'status': {$in: ['SCHEDULED','CONFIRMED']}}")
```
 
La création automatique des index est activée par la propriété `spring.data.mongodb.auto-index-creation=true`, servie par le Config Server.
 
---
 
# API REST et rôles
 
Toutes les routes passent par la Gateway (`http://localhost:8080`) et exigent un jeton Keycloak, sauf `/actuator/**`. Les rôles sont ceux du client Keycloak `appointment-service` : `admin`, `user`, `doctor`.
 
## Rendez-vous : `/api/appointments`
 
| Méthode | URL | Rôles | Description |
|---|---|---|---|
| GET | `/api/appointments` | admin, user, doctor | Liste, avec filtres facultatifs `patientId`, `doctorId`, `status`, triée par date |
| GET | `/api/appointments/{id}` | admin, user, doctor | Détail d'un rendez-vous |
| GET | `/api/appointments/my` | doctor | Agenda du médecin connecté (trouvé par l'e-mail du jeton) |
| GET | `/api/appointments/availability?doctorId=&date=` | admin, user, doctor | Créneaux libres et occupés d'un médecin pour un jour |
| GET | `/api/appointments/instance` | admin, user, doctor | Port de l'instance qui répond (test du load balancing) |
| POST | `/api/appointments` | admin, user | Création d'un rendez-vous |
| PUT | `/api/appointments/{id}` | admin, doctor | Modification de `dateTime` et `reason` uniquement |
| PATCH | `/api/appointments/{id}/cancel` | admin, user, doctor | Annulation |
| PATCH | `/api/appointments/{id}/confirm` | admin, doctor | Confirmation |
| PATCH | `/api/appointments/{id}/complete` | admin, doctor | Rendez-vous terminé |
| DELETE | `/api/appointments/{id}` | admin | Suppression définitive |
 
## Médecins : `/api/doctors`
 
| Méthode | URL | Rôles | Description |
|---|---|---|---|
| GET | `/api/doctors` | admin, user, doctor | Liste des médecins |
| GET | `/api/doctors/{id}` | admin, user, doctor | Détail d'un médecin |
| GET | `/api/doctors/me` | doctor | Profil du médecin connecté |
| PUT | `/api/doctors/me` | doctor | Modifie son prénom, son nom et sa spécialité (pas son e-mail) |
| POST | `/api/doctors` | admin | Création (e-mail unique, converti en minuscules) |
| PUT | `/api/doctors/{id}` | admin | Modification |
| DELETE | `/api/doctors/{id}` | admin | Suppression |
 
## Exemples
 
Créer un rendez-vous :
 
```
POST http://localhost:8080/api/appointments
Authorization: Bearer <jeton>
 
{
  "patientId": "1",
  "doctorId": "<id du médecin>",
  "dateTime": "2027-02-10T10:00:00",
  "reason": "Checkup"
}
```
 
Disponibilités d'un médecin :
 
```
GET http://localhost:8080/api/appointments/availability?doctorId=<id>&date=2027-03-01
```
 
```json
{
  "doctorId": "<id>",
  "date": "2027-03-01",
  "busy": ["09:00"],
  "free": ["09:30", "10:00", "10:30", "..."]
}
```
 
---
 
# Règles métier
 
## Création d'un rendez-vous
 
Les règles locales sont vérifiées avant l'appel réseau :
 
| Règle | Code HTTP |
|---|---|
| `dateTime` absente ou dans le passé | 400 |
| Médecin inexistant | 404 |
| Le médecin a déjà un rendez-vous actif (`SCHEDULED` ou `CONFIRMED`) à cette date et heure | 409 |
| `patientId` n'est pas un nombre | 400 |
| Patient inexistant dans `patient-service` | 404 |
| `patient-service` indisponible | 503 |
| Réponse illisible de `patient-service` | 502 |
 
Le statut est toujours forcé à `SCHEDULED` à la création : il ne peut pas être choisi par le client. Une notification est envoyée à RabbitMQ après l'enregistrement.
 
## Cycle de vie des statuts
 
```
SCHEDULED ──confirm──> CONFIRMED ──complete──> DONE
    │                      │
    └───────cancel─────────┴──────────────────> CANCELLED
```
 
- `DONE` et `CANCELLED` sont des états finaux.
- Une transition interdite renvoie **409** (par exemple annuler un rendez-vous `DONE`).
- Tout utilisateur connecté avec un rôle peut annuler. Seuls `admin` et `doctor` peuvent confirmer ou terminer.
 
## Modification
 
`PUT /api/appointments/{id}` ne change que `dateTime` et `reason`. Le patient, le médecin et le statut ne peuvent pas être modifiés depuis le corps de la requête. Un rendez-vous `DONE` ou `CANCELLED` ne peut plus être modifié (409). Le nouveau créneau doit être dans le futur (400) et libre (409).
 
## Un médecin ne gère que ses rendez-vous
 
Pour `confirm`, `complete` et `PUT`, un médecin (non admin) doit être le médecin du rendez-vous. Son profil est retrouvé par l'e-mail du jeton. Sinon : **403**.
 
## Disponibilités
 
Le service n'a pas d'horaires de travail en base : les créneaux sont définis dans le code, de 30 minutes entre 09:00 et 17:00 (16 créneaux par jour).
 
- Un créneau est **occupé** s'il a un rendez-vous actif ; les rendez-vous annulés ou terminés ne comptent pas.
- Les créneaux déjà passés ne sont ni libres ni occupés.
- Un rendez-vous hors de la grille de 30 minutes (par exemple 10:15) n'apparaît pas comme occupé : utiliser des heures pleines ou demi-heures.
- Médecin inconnu : 404. Paramètre `date` absent ou invalide : 400.
 
## Médecins
 
- L'e-mail est obligatoire, nettoyé (espaces retirés) et converti en minuscules, comme Keycloak.
- Création ou modification avec un e-mail déjà utilisé : **409**.
- `PUT /api/doctors/me` ignore l'e-mail, qui est le lien avec le compte Keycloak.
- Un `DuplicateKeyException` MongoDB (cas rare de deux requêtes simultanées) est transformé en 409 par `RemoteErrorHandler`.
 
## Gestion des erreurs
 
| Cas | Code | Message |
|---|---|---|
| Patient introuvable (`FeignException.NotFound`) | 404 | Patient not found |
| Réponse illisible (`DecodeException`) | 502 | Unreadable response from patient-service |
| `patient-service` indisponible (`FeignException`) | 503 | patient-service unavailable |
| Valeur déjà utilisée (index unique) | 409 | This value is already used (time slot or email) |
 
---
 
# Communication avec les autres services
 
## OpenFeign (synchrone) : vérifier le patient
 
```java
@FeignClient(name = "patient-service")
public interface PatientClient {
    @GetMapping("/api/patients/{id}")
    PatientDto getPatientById(@PathVariable("id") Long id);
}
```
 
- Le client utilise le **nom du service** (`patient-service`) : Eureka fournit l'adresse et le load balancing.
- `FeignAuthConfig` retransmet l'en-tête `Authorization` de la requête entrante, pour que le jeton Keycloak suive jusqu'à `patient-service`.
- Les erreurs distantes sont transformées en codes HTTP par `RemoteErrorHandler`.
 
## RabbitMQ (asynchrone) : notifier la création
 
Après chaque création, `AppointmentProducer` envoie un message texte dans la file durable `appointmentQueue` :
 
```
<préfixe>: patient <patientId> with doctor <doctorId> on <dateTime>
```
 
Le préfixe est la propriété `smartcare.notification.prefix`, servie par le Config Server (valeur par défaut : `New appointment`). Elle peut être changée sans redémarrer le service (voir les ateliers 6 et 7).
 
Un consommateur dans le service d'un coéquipier affiche la notification. Le producteur n'attend pas de réponse : si le consommateur est arrêté, le message reste dans la file.
 
```properties
spring.rabbitmq.host=localhost
spring.rabbitmq.port=5672
spring.rabbitmq.username=guest
spring.rabbitmq.password=guest
```
 
Ces valeurs sont dans le dépôt `smartcare-config` (hôte et port dans `application.properties`, identifiants dans `appointment-service.properties`).
 
---
 
# Scénarios de test
 
Tous les appels passent par la Gateway (port 8080). Les jetons expirent après 5 minutes. Utilisateurs de test : `ahmed` (admin), `amine` (user), `sara` (doctor).
 
## Rôles et profils
 
| Requête | Jeton | Résultat attendu |
|---|---|---|
| `GET /api/doctors` | ahmed | 200 |
| `POST /api/doctors` | amine | 403 |
| `GET /api/appointments` | sara | 200 |
| `POST /api/appointments` | sara | 403 |
| `GET /api/doctors/me` | sara | 200 (son profil) |
| `GET /api/doctors/me` | ahmed | 403 |
| `PUT /api/doctors/me` avec `{"specialty":"Neurology"}` | sara | 200, spécialité modifiée |
| `PUT /api/doctors/me` avec un autre e-mail | sara | 200, e-mail inchangé |
| `POST /api/doctors` avec un e-mail existant (même en majuscules) | ahmed | 409 |
| `POST /api/doctors` avec un nouvel e-mail `Nour@Test.com` | ahmed | 201, stocké en `nour@test.com` |
 
## Création et règles métier
 
| Requête | Résultat attendu |
|---|---|
| Rendez-vous valide | 201, statut `SCHEDULED`, notification RabbitMQ |
| Même médecin, même heure | 409 |
| `patientId` inexistant (`9999`) | 404 « Patient not found » |
| Date dans le passé | 400 |
 
## Statuts, filtres, disponibilités
 
| Requête | Jeton | Résultat attendu |
|---|---|---|
| `PATCH /{id}/confirm` | amine | 403 |
| `PATCH /{id}/confirm` (rendez-vous de Sara) | sara | 200, `CONFIRMED` |
| `PATCH /{id}/confirm` (rendez-vous d'un autre médecin) | sara | 403 |
| `PATCH /{id}/complete` | sara | 200, `DONE` |
| `PATCH /{id}/cancel` sur un rendez-vous `DONE` | amine | 409 |
| `PATCH /{id}/cancel` sur un rendez-vous `SCHEDULED` | amine | 200, `CANCELLED` |
| `GET /api/appointments?doctorId=<id>` | ahmed | 200, uniquement ses rendez-vous |
| `GET /api/appointments?status=CANCELLED` | ahmed | 200 (`[]` si aucun) |
| `GET /api/appointments/my` | sara | 200, son agenda trié par date |
| `GET /api/appointments/my` | amine | 403 |
| `PUT /{id}` avec une date passée | sara | 400 |
| `PUT /{id}` d'un autre médecin | sara | 403 |
| `GET /availability?doctorId=<id>&date=<jour avec un rendez-vous à 09:00>` | amine | 200, `busy` contient `09:00`, 15 créneaux libres |
| `GET /availability` pour un jour sans rendez-vous | amine | 200, `busy` vide, 16 créneaux libres |
| `GET /availability` avec `doctorId` inconnu | amine | 404 |
| `GET /availability` sans `date` | amine | 400 |
| `GET /availability` sans jeton | aucun | 401 |
 
## Créneau libéré par une annulation
 
| Étape | Résultat attendu |
|---|---|
| Créer un rendez-vous à un créneau libre | 201 |
| L'annuler | 200, `CANCELLED` |
| `GET /availability` du même jour | le créneau est de nouveau dans `free` |
| Réserver le même médecin au même créneau | 201 |
| Le réserver une troisième fois | 409 |
 
---
 
# Atelier 1 : Serveur Eureka
 
## Architecture
 
| Service | Technologie | Port | Nom dans Eureka |
|---|---|---|---|
| Eureka Server (`Backend/eureka-server`) | Spring Boot 3.5.6 | 8761 | aucun |
| Appointment Service | Spring Boot 3.5.6 + MongoDB | 8085 | APPOINTMENT-SERVICE |
 
Le service s'enregistre auprès d'Eureka grâce à `@EnableDiscoveryClient` et à la dépendance
`spring-cloud-starter-netflix-eureka-client` (Spring Cloud 2025.0.0).
 
## Configuration (`application.properties`)
 
```properties
spring.application.name=appointment-service
server.port=8085
eureka.client.service-url.defaultZone=http://localhost:8761/eureka
eureka.client.register-with-eureka=true
eureka.client.fetch-registry=true
eureka.instance.prefer-ip-address=true
```
 
## Plusieurs instances
 
Une deuxième instance est lancée sur le port 8095 (`-Dserver.port=8095`).
Les deux instances partagent la même base MongoDB (`appointment_db`).
 
![Dashboard Eureka avec 2 instances](screenshots/eureka-dashboard-2-instances.png)
 
---
 
# Atelier 2 : Observabilité avec Spring Boot Actuator
 
## Configuration
 
```properties
management.endpoints.web.exposure.include=health,info,metrics
management.endpoint.health.show-details=always
eureka.client.healthcheck.enabled=true
management.info.env.enabled=true
info.app.name=appointment-service
info.app.version=1.0.0
info.app.description=Microservice de gestion des rendez-vous
info.app.team=TuniTech
```
 
Les routes `/actuator/**` sont accessibles sans jeton (voir l'atelier 4), pour que la supervision et les contrôles d'état fonctionnent.
 
## `/actuator/health`
 
Statut UP, avec le composant `mongo` :
 
![Health UP](screenshots/actuator-health-up.png)
 
## `/actuator/info`
 
![Info](screenshots/actuator-info.png)
 
## `/actuator/metrics`
 
![Metrics](screenshots/actuator-metrics.png)
 
## Panne de la base de données
 
MongoDB a été arrêté. Le service passe **DOWN** (le composant `mongo` signale une erreur
de connexion) et Eureka reçoit ce statut grâce à `eureka.client.healthcheck.enabled=true`.
 
![Health DOWN](screenshots/actuator-health-down.png)
 
![Dashboard Eureka : DOWN](screenshots/eureka-dashboard-down.png)
 
Après le redémarrage de MongoDB, le service repasse **UP** :
 
![Health après récupération](screenshots/actuator-health-recovered.png)
 
## Métriques `http.server.requests`
 
| Mesure | Toutes les requêtes | `?tag=status:200` |
|---|---|---|
| COUNT | 8 | 7 |
| TOTAL_TIME | 30,29 s | 0,387 s |
| MAX | 0,0 s (fenêtre déjà réinitialisée) | 0,1665 s |
 
![Métriques http.server.requests](screenshots/metrics-http-requests.png)
 
![Métriques status:200](screenshots/metrics-http-requests-200.png)
 
**Réponse à la question de l'atelier :** le service a traité **8 requêtes** au total.
La requête réussie la plus lente a duré environ **0,17 s** (MAX). Le filtre `status:200`
ne compte que les requêtes réussies : **7**. La différence correspond à la réponse **503**
de `/actuator/health` pendant l'arrêt de MongoDB (qui explique aussi les 30 s de
TOTAL_TIME, le temps d'attente du timeout) et à une réponse **404** sur une URL inconnue.
 
---
 
# Atelier 3 : API Gateway (configuration dynamique) et Circuit Breaker
 
> Depuis l'atelier 4 (Keycloak), le service exige un jeton : les appels de cet atelier
> ont été réalisés avant l'activation de la sécurité.
 
## Architecture
 
| Service | Technologie | Port | Nom dans Eureka |
|---|---|---|---|
| Eureka Server (`Backend/eureka-server`) | Spring Boot 3.5.6 | 8761 | aucun |
| API Gateway (`Backend/gateway`) | Spring Cloud Gateway Server MVC | 8080 | SMARTCARE-API-GATEWAY |
| Appointment Service | Spring Boot 3.5.6 + MongoDB | 8085 et 8086 | APPOINTMENT-SERVICE |
 
La Gateway est le point d'entrée unique du projet. Elle s'enregistre auprès d'Eureka et
route les requêtes vers les microservices **par leur nom de service** (`lb://...`), sans
connaître leur adresse ni leur port. La liste complète des endpoints du service est dans la section [API REST et rôles](#api-rest-et-rôles).
 
## 1. Routage dynamique
 
La Gateway utilise le profil `dynamic` par défaut (`GATEWAY_PROFILE`). La route du service
(`application-dynamic.properties`) :
 
```properties
spring.cloud.gateway.server.webmvc.routes[1].id=appointment-service
spring.cloud.gateway.server.webmvc.routes[1].uri=lb://APPOINTMENT-SERVICE
spring.cloud.gateway.server.webmvc.routes[1].predicates[0]=Path=/api/appointments/**,/api/appointments
```
 
La Gateway et le service sont enregistrés dans Eureka :
 
![Dashboard Eureka : Gateway et Appointment Service](screenshots/01-eureka-dashboard.png)
 
Même réponse en appelant directement le service (port 8085) et via la Gateway (port 8080) :
 
![Appel direct sur 8085](screenshots/02-appointments-direct-8085.png)
 
![Appel via la Gateway sur 8080](screenshots/03-appointments-via-gateway-8080.png)
 
## 2. Load balancing
 
Deux instances du service (ports 8085 et 8086, la seconde lancée avec `-Dserver.port=8086`)
sont enregistrées sous le même nom `APPOINTMENT-SERVICE` :
 
![Eureka : 2 instances](screenshots/04-eureka-two-instances.png)
 
En appelant `GET http://localhost:8080/api/appointments/instance` plusieurs fois via la
Gateway, les ports alternent entre les deux instances. C'est la stratégie par défaut de
Spring Cloud LoadBalancer, **Round Robin** :
 
![Répartition Round Robin](screenshots/05-load-balancing-roundrobin.png)
 
## 3. Circuit Breaker (Resilience4j)
 
### Configuration
 
Dépendance ajoutée à la Gateway (version MVC, pas la version `reactor`) :
 
```xml
<dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-circuitbreaker-resilience4j</artifactId>
</dependency>
```
 
Filtre `CircuitBreaker` sur la route du service (`application-dynamic.properties`) :
 
```properties
spring.cloud.gateway.server.webmvc.routes[1].filters[0].name=CircuitBreaker
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.id=appointmentCB
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.fallbackUri=forward:/fallback/appointments
spring.cloud.gateway.server.webmvc.routes[1].filters[0].args.statusCodes=500,502,503,504
```
 
Paramètres Resilience4j (`application.properties` de la Gateway) :
 
```properties
resilience4j.circuitbreaker.instances.appointmentCB.sliding-window-size=5
resilience4j.circuitbreaker.instances.appointmentCB.minimum-number-of-calls=3
resilience4j.circuitbreaker.instances.appointmentCB.failure-rate-threshold=50
resilience4j.circuitbreaker.instances.appointmentCB.wait-duration-in-open-state=30s
resilience4j.circuitbreaker.instances.appointmentCB.permitted-number-of-calls-in-half-open-state=2
resilience4j.circuitbreaker.instances.appointmentCB.automatic-transition-from-open-to-half-open-enabled=true
resilience4j.circuitbreaker.instances.appointmentCB.register-health-indicator=true
management.health.circuitbreakers.enabled=true
```
 
| Paramètre | Valeur |
|---|---|
| sliding-window-size | 5 |
| minimum-number-of-calls | 3 |
| failure-rate-threshold | 50 % |
| wait-duration-in-open-state | 30 s |
| permitted-number-of-calls-in-half-open-state | 2 |
 
Seuls les codes 500, 502, 503 et 504 comptent comme des échecs : les réponses métier (400, 403, 404, 409) traversent la Gateway sans ouvrir le circuit.
 
### Fallback
 
Si le service est indisponible, la Gateway répond avec le contrôleur de repli
`FallbackController` (`/fallback/appointments`) :
 
```json
{"message": "Appointment service is temporarily unavailable", "degraded": true}
```
 
### Test
 
L'état du circuit est visible dans `http://localhost:8080/actuator/health`.
 
**État normal (CLOSED)** : les instances sont démarrées, les requêtes passent.
 
![Circuit CLOSED](screenshots/07-circuitbreaker-closed.png)
 
**Indisponibilité** : les deux instances du service sont arrêtées. Les requêtes reçoivent
la réponse de repli au lieu d'une erreur :
 
![Réponse de fallback](screenshots/08-fallback-response.png)
 
**Circuit OPEN** : après plusieurs échecs (taux d'échec supérieur à 50 %), le circuit
s'ouvre et les appels suivants ne sont plus transmis au service :
 
![Circuit OPEN](screenshots/09-circuitbreaker-open.png)
 
**Récupération** : une instance est redémarrée. Après le délai d'attente (30 s), le circuit
passe en HALF_OPEN puis revient à CLOSED après 2 appels réussis :
 
![Circuit CLOSED après récupération](screenshots/10-circuitbreaker-recovered.png)
 
---
 
# Atelier 4 : Sécuriser le microservice avec Keycloak
 
## Objectif
 
Sécuriser l'Appointment Service avec **Keycloak** (OAuth 2.0 / OpenID Connect) :
 
- sans jeton, toute requête est refusée (**401**) ;
- avec un jeton valide, la requête passe (**200**) ;
- les méthodes sont autorisées selon le rôle du jeton : un utilisateur sans le bon rôle reçoit **403**.
 
## Architecture
 
| Élément | Valeur |
|---|---|
| Keycloak | 26.8.3, installation locale, port **8089** |
| Realm | `SmartCare_Realm` |
| Client | `appointment-service` (OpenID Connect, client confidentiel) |
| Rôles du client | `admin`, `user`, `doctor` |
| Utilisateurs | `ahmed` (rôle `admin`), `amine` (rôle `user`), `sara` (rôle `doctor`) |
| Service sécurisé | Appointment Service, port 8085 |
 
Le secret du client et les mots de passe ne sont jamais versionnés.
 
## 1. Démarrer Keycloak
 
Depuis le dossier `bin` de Keycloak (Windows). Le JDK 17 est indiqué pour cette fenêtre uniquement :
 
```
set "JAVA_HOME=C:\Users\Lyna\.jdks\jbr-17.0.14"
set "PATH=%JAVA_HOME%\bin;%PATH%"
kc.bat start-dev --http-port=8089
```
 
Console d'administration : `http://localhost:8089`.
 
## 2. Configuration de Keycloak
 
### Realm
 
Un realm dédié au projet, `SmartCare_Realm` (le realm `master` sert uniquement à administrer Keycloak) :
 
![Realm SmartCare_Realm](screenshots/keycloak-01-realm.png)
 
### Client
 
Client `appointment-service`, avec **Client authentication** activé et les flux **Standard flow**, **Direct access grants** (jeton par nom d'utilisateur et mot de passe) et **Service accounts roles** (Client Credentials) :
 
![Liste des clients](screenshots/keycloak-02-clients.png)
 
![Client appointment-service](screenshots/keycloak-03-client-appointment-service.png)
 
### Rôles et utilisateurs
 
Trois rôles de client (`admin`, `user`, `doctor`) et trois utilisateurs :
 
| Utilisateur | Rôle |
|---|---|
| ahmed | admin |
| amine | user |
| sara (`sara@test.com`) | doctor |
 
L'e-mail de Sara dans Keycloak correspond à l'e-mail de son document `Doctor` dans MongoDB : c'est ce lien qui permet les routes `/me` et `/my`.
 
![Rôle admin d'Ahmed](screenshots/keycloak-04-role-ahmed-admin.png)
 
![Rôle user d'Amine](screenshots/keycloak-05-role-amine-user.png)
 
## 3. Obtenir un jeton
 
Requête `POST` sur le endpoint de jeton du realm, en `x-www-form-urlencoded` (flux Password, réservé aux tests en développement) :
 
```
POST http://localhost:8089/realms/SmartCare_Realm/protocol/openid-connect/token
 
grant_type=password
client_id=appointment-service
client_secret=<secret du client>
username=ahmed
password=<mot de passe>
```
 
![Jeton obtenu dans Postman](screenshots/keycloak-06-token-postman.png)
 
Le jeton est un JWT valable 5 minutes. Décodé sur jwt.io, le rôle se trouve dans `resource_access` :
 
```json
"resource_access": {
  "appointment-service": { "roles": ["admin"] }
}
```
 
![Jeton décodé : rôle admin](screenshots/keycloak-07-jwt-role-admin.png)
 
## 4. Configuration Spring Boot
 
### Dépendance (`pom.xml`)
 
```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
</dependency>
```
 
### Realm de confiance
 
```properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8089/realms/SmartCare_Realm
```
 
### `SecurityConfig`
 
Le service vérifie la signature, l'émetteur et l'expiration du jeton. Un convertisseur transforme les rôles de `resource_access` en autorités Spring (`ROLE_admin`, `ROLE_user`, `ROLE_doctor`), car Spring ne lit pas ce claim par défaut. Les routes `/actuator/**` restent publiques ; tout le reste exige un jeton :
 
```java
@Configuration
@EnableMethodSecurity
public class SecurityConfig {
 
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/**").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth.jwt(
                        jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())));
        return http.build();
    }
 
    private JwtAuthenticationConverter keycloakConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(token -> {
            Map<String, Object> access = token.getClaimAsMap("resource_access");
            if (access == null
                    || !(access.get("appointment-service") instanceof Map<?, ?> client)
                    || !(client.get("roles") instanceof Collection<?> roles)) {
                return List.of();
            }
            return roles.stream()
                    .<GrantedAuthority>map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                    .toList();
        });
        return converter;
    }
}
```
 
### Règles par rôle (contrôleurs)
 
Les règles sont posées avec `@PreAuthorize` sur chaque méthode. Le détail route par route est dans [API REST et rôles](#api-rest-et-rôles). En résumé :
 
| Rôle | Peut faire |
|---|---|
| `admin` | Tout, y compris supprimer et gérer les médecins |
| `user` | Lire, réserver et annuler un rendez-vous |
| `doctor` | Lire, consulter son profil et son agenda, confirmer, terminer et modifier **ses propres** rendez-vous |
 
## 5. Tests
 
| Test | Résultat attendu | Résultat |
|---|---|---|
| `GET /api/appointments` sans jeton | 401 | OK |
| `GET /api/appointments` avec jeton | 200 | OK |
| `GET` avec le jeton d'Amine (`user`) | 200 | OK |
| `DELETE` avec le jeton d'Amine (`user`) | 403 | OK |
| `DELETE` avec le jeton d'Ahmed (`admin`) | 204 | OK |
| `GET /actuator/health` sans jeton | 200, `UP` | OK |
 
**Sans jeton : 401** (appel direct au service, port 8085) :
 
![Sans jeton : 401](screenshots/securite-01-sans-token-401.png)
 
**Avec jeton : 200** :
 
![Avec jeton : 200](screenshots/securite-02-avec-token-200.png)
 
**Amine (`user`) lit les rendez-vous : 200** :
 
![Amine GET : 200](screenshots/securite-03-amine-get-200.png)
 
**Amine (`user`) tente de supprimer : 403** (authentifié mais pas autorisé) :
 
![Amine DELETE : 403](screenshots/securite-04-amine-delete-403.png)
 
**Ahmed (`admin`) supprime : 204** :
 
![Ahmed DELETE : 204](screenshots/securite-05-ahmed-delete-204.png)
 
**401 ou 403 ?** Le 401 signifie « pas authentifié » (jeton absent, invalide ou expiré). Le 403 signifie « authentifié mais pas autorisé » (rôle manquant).
 
Les scénarios avec le rôle `doctor` et les règles métier sont décrits dans [Scénarios de test](#scénarios-de-test).
 
---
 
# Atelier 5 : Dockeriser le microservice
 
## Objectif
 
Packager l'Appointment Service dans une image Docker, l'exécuter dans un conteneur, la publier sur Docker Hub, puis la tester sur une machine distante (KillerCoda).
 
## 1. Génération du jar
 
```
mvnw.cmd clean install -DskipTests
```
 
`-DskipTests` évite que les tests essaient de joindre MongoDB, RabbitMQ et Keycloak. Le jar est créé dans `target/` : `appointment-serviceMangodb-0.0.1-SNAPSHOT.jar`.
 
## 2. Dockerfile
 
Placé à la racine du projet, à côté de `pom.xml`, sur le modèle de l'atelier :
 
```dockerfile
FROM eclipse-temurin:17
EXPOSE 8085
ADD target/appointment-serviceMangodb-0.0.1-SNAPSHOT.jar appointment.jar
ENTRYPOINT ["java", "-jar", "appointment.jar"]
```
 
| Instruction | Rôle |
|---|---|
| `FROM` | Image de base avec Java 17, comme le projet |
| `EXPOSE` | Port du service (8085) |
| `ADD` | Copie le jar de `target/` dans l'image |
| `ENTRYPOINT` | Commande de démarrage du service |
 
Un fichier `.dockerignore` exclut `.git`, `.idea` et `*.iml` du contexte de build.
 
![Arborescence du projet](screenshots/docker-01-arborescence-dockerfile.png)
 
![Dockerfile](screenshots/docker-02-dockerfile.png)
 
## 3. Construction de l'image
 
```
docker build -t appointment-service .
docker images
```
 
![docker build](screenshots/docker-03-docker-build.png)
 
![Image dans Docker](screenshots/docker-04-docker-images.png)
 
## 4. Exécution du conteneur
 
Dans un conteneur, `localhost` désigne le conteneur lui-même. Les adresses de MongoDB, Eureka, RabbitMQ et Keycloak, qui tournent sur le PC, sont donc remplacées par des **variables d'environnement**, sans reconstruire l'image. `host.docker.internal` désigne le PC depuis Docker Desktop.
 
```
docker run -d -p 8085:8085 --name appointmentContainer ^
  -e SPRING_DATA_MONGODB_URI=mongodb://host.docker.internal:27017/appointment_db ^
  -e EUREKA_CLIENT_SERVICE_URL_DEFAULTZONE=http://host.docker.internal:8761/eureka ^
  -e EUREKA_INSTANCE_PREFER_IP_ADDRESS=false ^
  -e EUREKA_INSTANCE_HOSTNAME=localhost ^
  -e EUREKA_INSTANCE_INSTANCE_ID=appointment-service:8085 ^
  -e SPRING_RABBITMQ_HOST=host.docker.internal ^
  -e SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://host.docker.internal:8089/realms/SmartCare_Realm/protocol/openid-connect/certs ^
  appointment-service
```
 
| Variable | Rôle |
|---|---|
| `SPRING_DATA_MONGODB_URI` | Remplace l'adresse MongoDB de `application.properties` |
| `EUREKA_CLIENT_SERVICE_URL_DEFAULTZONE` | Adresse du serveur Eureka |
| `EUREKA_INSTANCE_HOSTNAME=localhost` | Le service s'enregistre avec une adresse que la Gateway (sur le PC) peut joindre, grâce au port 8085 publié |
| `EUREKA_INSTANCE_INSTANCE_ID` | Nom lisible dans Eureka à la place de l'identifiant du conteneur |
| `SPRING_RABBITMQ_HOST` | Adresse de RabbitMQ |
| `...JWK_SET_URI` | Le conteneur récupère les clés de Keycloak via `host.docker.internal`. L'`issuer-uri` reste `localhost:8089`, car c'est l'émetteur écrit dans les jetons |
 
![docker run](screenshots/docker-05-docker-run-local.png)
 
### Problème rencontré : réponse de repli de la Gateway
 
Au premier lancement, `GET /api/appointments` via la Gateway renvoyait `200` avec `{"degraded": true, ...}`, c'est-à-dire la réponse de repli du Circuit Breaker. Deux causes :
 
1. Le service s'était enregistré dans Eureka avec l'identifiant interne du conteneur (`71ab31be9d9e`), qu'une Gateway située sur le PC ne peut pas résoudre. Correction : `EUREKA_INSTANCE_HOSTNAME=localhost`.
2. L'ancienne instance restait listée, car l'expiration des baux est désactivée sur notre serveur Eureka (`Lease expiration enabled: false`). La Gateway alternait entre l'instance morte et la nouvelle. Correction : suppression de l'instance par `DELETE /eureka/apps/APPOINTMENT-SERVICE/<instanceId>`.
 
![Eureka : une seule instance](screenshots/docker-06-eureka-un-instance.png)
 
Résultat : la Gateway renvoie les vrais rendez-vous, servis par le conteneur.
 
![Gateway : 200 avec les rendez-vous](screenshots/docker-07-gateway-200.png)
 
## 5. Publication sur Docker Hub
 
```
docker login
docker tag appointment-service lynamoujahed/appointment-service:v1.0
docker push lynamoujahed/appointment-service:v1.0
```
 
![docker push](screenshots/docker-08b-push.png)
 
![Image visible dans Docker Desktop](screenshots/docker-08-hub-desktop.png)
 
![Dépôt sur Docker Hub](screenshots/docker-09-hub-repository.png)
 
## 6. Test sur KillerCoda
 
KillerCoda est une machine distante (Playgrounds → Ubuntu) qui n'a aucune de nos images locales ni aucun de nos services.
 
```
docker pull lynamoujahed/appointment-service:v1.0
```
 
Le service crée un index unique MongoDB au démarrage (`auto-index-creation=true`). Sans MongoDB, il s'arrête. On démarre donc un conteneur MongoDB sur un réseau commun : les conteneurs s'y joignent par leur nom (`mongo` remplace `localhost`).
 
```
docker network create smartcare
docker run -d --name mongo --network smartcare mongo:7
docker run -d -p 8085:8085 --name appointment1 --network smartcare \
  -e SPRING_DATA_MONGODB_URI=mongodb://mongo:27017/appointment_db \
  lynamoujahed/appointment-service:v1.0
docker ps
curl http://localhost:8085/actuator/info
```
 
Eureka et RabbitMQ n'existent pas sur KillerCoda : leurs erreurs apparaissent dans les logs, mais le service reste démarré (simples tentatives de reconnexion).
 
![docker ps sur KillerCoda](screenshots/docker-10-killercoda-docker-ps.png)
 
![curl /actuator/info](screenshots/docker-11-killercoda-curl-info.png)
 
Le port 8085 est ensuite ouvert via **Traffic / Ports** :
 
![/actuator/info dans le navigateur](screenshots/docker-12-killercoda-navigateur.png)
 
## Tests
 
| Test | Résultat attendu | Résultat |
|---|---|---|
| `docker build` | Image `appointment-service` créée | OK |
| Conteneur local, `/actuator/health` | UP | OK |
| Enregistrement dans Eureka | `appointment-service:8085`, UP | OK |
| `GET /api/appointments` via la Gateway avec jeton | 200 avec les rendez-vous | OK |
| `docker push` | Image visible sur Docker Hub (`v1.0`) | OK |
| Pull et exécution sur KillerCoda | `/actuator/info` renvoie le JSON du service | OK |
 
## Conclusion
 
- Les variables d'environnement permettent de changer les adresses des dépendances sans reconstruire l'image.
- Deux conteneurs ne se joignent par leur nom que s'ils partagent un réseau Docker.
- Le test sur KillerCoda prouve que l'image se télécharge et démarre. Le test complet avec toutes les dépendances est fait avec Docker Compose (voir le `README.md` du dossier `Backend`).
 
---
 
# Atelier 6 : Configuration centralisée avec Spring Cloud Config
 
## Objectif
 
Sortir la configuration d'`appointment-service` de son jar et la centraliser dans un dépôt Git versionné, servi par un **Config Server**. Une valeur de configuration peut alors être changée sans reconstruire ni redémarrer le service.
 
- Dépôt de configuration : https://github.com/LynaMoujahed/smartcare-config
- Image Docker du serveur : `lynamoujahed/smartcare-config:1.0`
 
## Architecture
 
| Élément | Rôle | Port |
|---|---|---|
| config-server (`Backend/config-server`) | Sert la configuration (`@EnableConfigServer`) | 8888 |
| smartcare-config (GitHub) | Dépôt qui contient les fichiers `.properties` | — |
| appointment-service | Client : lit sa configuration au démarrage | 8085 |
 
```mermaid
flowchart LR
    GH[("GitHub : smartcare-config")] -- "lit" --> CS["config-server :8888"]
    AP["appointment-service :8085"] -- "GET /appointment-service/{profil}" --> CS
```
 
`patient-service` et la Gateway, qui sont les projets de nos coéquipiers, gardent leurs variables d'environnement.
 
## 1. Le Config Server
 
Un projet Spring Boot de plus, dans `Backend/config-server` : dépendances `spring-cloud-config-server` et `spring-boot-starter-actuator`, classe principale annotée `@SpringBootApplication` et `@EnableConfigServer`, port 8888.
 
Il a d'abord été testé avec le backend **native** (fichiers dans le classpath du jar), puis basculé sur le backend **Git**.
 
![Config Server démarré : /actuator/health](screenshots/Screenshot%20(2149).png)
 
Le serveur répond en HTTP : `/{application}/{profil}` renvoie les sources de configuration, la plus prioritaire en premier. En backend native, appointment-service reçoit deux sources :
 
![Backend native : /appointment-service/default](screenshots/Screenshot%20(2150).png)
 
## 2. Le dépôt smartcare-config
 
Les fichiers sont à la racine du dépôt. Le nom du fichier doit correspondre exactement à `spring.application.name` du client, et le fichier le plus précis l'emporte.
 
| Fichier | Lu par |
|---|---|
| `application.properties` | tous les clients (Eureka, RabbitMQ, Actuator) |
| `application-docker.properties` | tous les clients en profil `docker` |
| `appointment-service.properties` | appointment-service |
| `appointment-service-docker.properties` | appointment-service en profil `docker` |
 
`appointment-service.properties` reprend les propriétés des ateliers précédents (port, MongoDB, RabbitMQ, Keycloak, Feign, `info.app.*`) et ajoute la propriété du préfixe des notifications :
 
```properties
server.port=8085
spring.data.mongodb.uri=mongodb://localhost:27017/appointment_db
spring.data.mongodb.auto-index-creation=true
spring.rabbitmq.username=guest
spring.rabbitmq.password=guest
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8089/realms/SmartCare_Realm
smartcare.notification.prefix=Rendez-vous confirme
```
 
Le serveur lit ce dépôt avec le backend Git :
 
```properties
spring.application.name=config-server
server.port=8888
spring.cloud.config.server.git.uri=https://github.com/LynaMoujahed/smartcare-config
spring.cloud.config.server.git.default-label=main
spring.cloud.config.server.git.clone-on-start=true
management.endpoints.web.exposure.include=health,info
```
 
Avec le backend Git, la réponse contient la branche et le code du dernier commit (`version`), et les sources sont des fichiers du dépôt GitHub :
 
![Backend Git : /appointment-service/default](screenshots/Screenshot%20(2164).png)
 
## 3. Connecter appointment-service
 
La dépendance `spring-cloud-starter-config` est ajoutée au `pom.xml`. Le `application.properties` local est réduit à deux lignes :
 
```properties
spring.application.name=appointment-service
spring.config.import=optional:configserver:http://localhost:8888
```
 
Le nom doit rester `appointment-service`, car le serveur cherche `appointment-service.properties`.
 
Au démarrage, le log du service montre qu'il récupère sa configuration auprès du serveur :
 
![Fetching config from server](screenshots/Screenshot%20(2151).png)
 
Le port 8085 vient bien de la configuration reçue du serveur :
 
![Tomcat started on port 8085](screenshots/Screenshot%20(2152).png)
 
Le service démarre normalement :
 
![Started AppointmentServiceMangodbApplication](screenshots/Screenshot%20(2153).png)
 
Le health indique `clientConfigServer` en `UP` avec les sources `configserver:...`, ainsi que MongoDB, RabbitMQ et Eureka :
 
![Health d'appointment-service](screenshots/Screenshot%20(2154).png)
 
Le service est enregistré dans Eureka :
 
![Eureka : APPOINTMENT-SERVICE](screenshots/Screenshot%20(2155).png)
 
Le point `/actuator/env` indique la source de chaque propriété. Les sources commencent par `configserver:`, ce qui prouve que les valeurs viennent du Config Server et non du fichier local :
 
![Source de smartcare.notification.prefix](screenshots/Screenshot%20(2156).png)
 
![Source de spring.data.mongodb.uri](screenshots/Screenshot%20(2157).png)
 
## 4. Rafraîchissement à chaud
 
Le texte de la notification RabbitMQ n'est plus écrit dans le code. C'est la propriété `smartcare.notification.prefix`, lue dans `AppointmentProducer` avec `@Value` et `@RefreshScope` :
 
```java
@Service
@RefreshScope
public class AppointmentProducer {
 
    private final RabbitTemplate rabbitTemplate;
 
    @Value("${smartcare.notification.prefix:New appointment}")
    private String prefix;
 
    public AppointmentProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }
 
    public void sendNotification(String details) {
        String message = prefix + ": " + details;
        rabbitTemplate.convertAndSend(RabbitMQConfig.APPOINTMENT_QUEUE, message);
        System.out.println("Notification sent to RabbitMQ: " + message);
    }
}
```
 
Le contrôleur n'ajoute plus « New appointment : » lui-même : il envoie seulement les détails (`patient ... with doctor ... on ...`).
 
`/actuator/refresh` est accessible sans jeton (les routes `/actuator/**` sont publiques). Le service est démarré une seule fois et n'est jamais redémarré pendant la démonstration.
 
**1. Avant.** La notification porte le préfixe d'origine, `New appointment` :
 
![Avant : New appointment](screenshots/Screenshot%20(2161).png)
 
**2. Modification de la valeur** (`Rendez-vous confirme`), puis `POST /actuator/refresh`. La réponse liste la clé modifiée :
 
![Réponse de /actuator/refresh](screenshots/Screenshot%20(2162).png)
 
**3. Après.** Un nouveau rendez-vous utilise le nouveau texte, sans redémarrage :
 
![Après : Rendez-vous confirme](screenshots/Screenshot%20(2163).png)
 
### Le même scénario avec GitHub
 
Une fois la configuration dans GitHub, il suffit d'un commit. Ni le Config Server ni appointment-service ne sont redémarrés :
 
1. Commit sur GitHub : le préfixe passe de `Rendez-vous confirme` à `Rendez-vous via GitHub`.
 
![Commit sur le dépôt smartcare-config](screenshots/Screenshot%20(2167).png)
 
2. `POST /actuator/refresh` (réponse `["smartcare.notification.prefix"]`).
3. Le nouveau rendez-vous affiche le texte du commit :
 
![Rendez-vous via GitHub](screenshots/Screenshot%20(2166).png)
 
## 5. Profil docker
 
Dans Docker, les adresses changent : `mongo`, `rabbitmq`, `eureka-server` et `keycloak` remplacent `localhost`. Elles sont écrites une seule fois, dans les fichiers du profil `docker` du dépôt :
 
```properties
# application-docker.properties
eureka.client.service-url.defaultZone=http://eureka-server:8761/eureka
spring.rabbitmq.host=rabbitmq
 
# appointment-service-docker.properties
spring.data.mongodb.uri=mongodb://mongo:27017/appointment_db
spring.security.oauth2.resourceserver.jwt.jwk-set-uri=http://keycloak:8089/realms/SmartCare_Realm/protocol/openid-connect/certs
```
 
Avec `/appointment-service/docker`, le serveur renvoie quatre sources, de la plus précise à la plus générale : `appointment-service-docker.properties`, `appointment-service.properties`, `application-docker.properties`, `application.properties`.
 
![Profil docker : 4 sources](screenshots/Screenshot%20(2168).png)
 
L'`issuer-uri` reste `http://localhost:8089/...` dans `appointment-service.properties`, car c'est l'adresse écrite dans les jetons. Seule l'adresse de téléchargement des clés change en Docker (`jwk-set-uri` vers `keycloak:8089`).
 
Dans `docker-compose.yml`, appointment-service n'a plus que deux variables d'environnement et attend que le Config Server soit `healthy` :
 
```yaml
  appointment-service:
    depends_on:
      config-server:
        condition: service_healthy
      # mongo, rabbitmq, eureka-server, keycloak : inchangés
    environment:
      - SPRING_CONFIG_IMPORT=optional:configserver:http://config-server:8888
      - SPRING_PROFILES_ACTIVE=docker
```
 
La requête passe par la Gateway (port 8080) avec un jeton, et le rendez-vous est créé (201) :
 
![POST /api/appointments à travers la gateway](screenshots/Screenshot%20(2169).png)
 
appointment-service envoie la notification avec le texte venu du Config Server (`Rendez-vous en Docker`) :
 
![Notification envoyée par appointment-service](screenshots/Screenshot%20(2170).png)
 
patient-service la reçoit via RabbitMQ :
 
![Notification reçue par patient-service](screenshots/Screenshot%20(2171).png)
 
## 6. Priorité des sources
 
Ligne de commande > variables d'environnement > Config Server (fichier le plus précis d'abord) > `application.properties` local.
 
Une variable d'environnement oubliée dans le compose masquerait donc la valeur du dépôt. C'est pourquoi appointment-service n'en garde que deux dans le compose.
 
## Tests
 
| Test | Résultat attendu | Résultat |
|---|---|---|
| `GET :8888/actuator/health` | `UP` | OK |
| `GET :8888/appointment-service/default` (native) | 2 sources | OK |
| `GET :8888/appointment-service/default` (Git) | Commit dans `version`, sources GitHub | OK |
| `GET :8085/actuator/env/smartcare.notification.prefix` | Source `configserver:...` | OK |
| Modification du préfixe puis `POST /actuator/refresh` | `["smartcare.notification.prefix"]` | OK |
| Nouveau rendez-vous après le refresh | Nouveau préfixe dans la notification | OK |
| `GET :8888/appointment-service/docker` | 4 sources | OK |
| `POST /api/appointments` via la Gateway (Docker) | 201 et notification reçue | OK |
 
## Problèmes rencontrés
 
| Problème | Cause | Solution |
|---|---|---|
| Config Server en échec : « You need to configure a uri for the git repository » | Le `application.properties` du serveur contenait les deux lignes du client (port 8080, nom `appointment-service`, pas de profil `native`) | Restaurer le fichier du serveur : nom `config-server`, port 8888, profil `native` |
| Valeurs masquées (`******`) dans `/actuator/env` | Spring Boot 3 masque les valeurs par défaut | `management.endpoint.env.show-values=ALWAYS` (démonstration uniquement) |
| Changement de fichier invisible en backend native | Les fichiers sont dans le classpath du jar : il faut redémarrer le serveur | Passage au backend Git |
 
## Limites et sécurité
 
- Le dépôt `smartcare-config` est public : il ne contient que des valeurs de développement (`guest/guest`, adresses locales), aucun secret réel.
- Le secret du client Keycloak et les mots de passe réels restent hors du dépôt.
- `management.endpoint.env.show-values=ALWAYS` n'est à utiliser que pour une démonstration.
- Avec `optional:`, un service qui ne trouve pas le Config Server démarre quand même avec une configuration locale incomplète. En Docker, l'attente `service_healthy` évite ce cas.
 
---
 
# Atelier 7 : Spring Cloud Bus (bonus)
 
## Objectif
 
`POST /actuator/refresh` ne rafraîchit **qu'une** instance. Avec plusieurs instances, il faudrait un appel par instance. **Spring Cloud Bus** utilise RabbitMQ pour diffuser l'ordre de rafraîchissement : un seul appel à `/actuator/busrefresh` rafraîchit toutes les instances.
 
```mermaid
flowchart LR
    P["POST /actuator/busrefresh"] --> A["appointment-service :8085"]
    A -- "springCloudBus" --> R{{"RabbitMQ"}}
    R --> A
    R --> B["appointment-service :8086"]
```
 
## 1. Configuration
 
**Dépendance** ajoutée au `pom.xml` d'appointment-service :
 
```xml
<dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-bus-amqp</artifactId>
</dependency>
```
 
**Endpoint exposé** dans le fichier partagé `application.properties` du dépôt `smartcare-config` :
 
```properties
management.endpoints.web.exposure.include=health,info,metrics,refresh,env,busrefresh
```
 
**File dédiée à chaque instance.** Le `application.properties` local reçoit une troisième ligne :
 
```properties
spring.application.name=appointment-service
spring.config.import=optional:configserver:http://localhost:8888
spring.cloud.stream.bindings.springCloudBusInput.group=appointment-${server.port}
```
 
Chaque instance obtient ainsi sa propre file nommée (`springCloudBus.appointment-8085`, `springCloudBus.appointment-8086`). Avec un groupe commun, un seul des deux consommateurs aurait reçu le message.
 
**Deuxième instance.** Dans IntelliJ, la configuration d'exécution est copiée (`AppointmentService-8086`) avec l'argument de programme `--server.port=8086`. Un argument de ligne de commande l'emporte sur le Config Server : les deux instances partagent donc la même configuration, sauf le port.
 
## 2. Vérifications
 
Les deux instances récupèrent leur configuration auprès du Config Server :
 
![Instance 8085 : Fetching config](screenshots/Screenshot%20(2173).png)
 
![Instance 8086 : Fetching config](screenshots/Screenshot%20(2174).png)
 
Eureka affiche `APPOINTMENT-SERVICE` en `UP (2)`, avec les ports 8085 et 8086 :
 
![Eureka : 2 instances](screenshots/Screenshot%20(2172).png)
 
Les deux health sont `UP`, avec `clientConfigServer` et le binder RabbitMQ :
 
![Health de l'instance 8085](screenshots/Screenshot%20(2175).png)
 
![Health de l'instance 8086](screenshots/Screenshot%20(2176).png)
 
Dans RabbitMQ, l'exchange `springCloudBus` est apparu :
 
![Exchange springCloudBus](screenshots/Screenshot%20(2177).png)
 
Il est relié à deux files, une par instance :
 
![Bindings de l'exchange springCloudBus](screenshots/Screenshot%20(2180).png)
 
L'endpoint `busrefresh` est bien exposé (valeur issue du dépôt) :
 
![busrefresh dans la configuration exposée](screenshots/Screenshot%20(2178).png)
 
## 3. Démonstration : un seul appel pour deux instances
 
**1. Avant.** Les deux instances lisent l'ancien préfixe (`Rendez-vous en Docker`) :
 
![Préfixe avant : instance 8085](screenshots/Screenshot%20(2179).png)
 
Un rendez-vous est créé sur chaque instance :
 
![Rendez-vous créé sur 8085](screenshots/Screenshot%20(2183).png)
 
![Rendez-vous créé sur 8086](screenshots/Screenshot%20(2184).png)
 
**2. Commit sur GitHub.** Le préfixe devient `Rendez-vous via Bus`. Le Config Server sert déjà la nouvelle valeur, avec un nouveau code de commit, mais les instances ne l'ont pas encore lue :
 
![Config Server : nouvelle valeur](screenshots/Screenshot%20(2185).png)
 
**3. Un seul appel.** `POST http://localhost:8085/actuator/busrefresh` (sans corps ni jeton) renvoie **204 No Content**. Aucun appel n'est fait vers le port 8086 :
 
![busrefresh : 204](screenshots/Screenshot%20(2186).png)
 
**4. Résultat.** Les deux instances lisent maintenant le nouveau préfixe. L'instance 8086 n'a pourtant jamais été appelée :
 
![Préfixe après : instance 8086](screenshots/Screenshot%20(2187).png)
 
![Préfixe après : instance 8085](screenshots/Screenshot%20(2188).png)
 
**5. Comportement.** Un nouveau rendez-vous créé sur 8086 :
 
![Rendez-vous créé sur 8086 après le Bus](screenshots/Screenshot%20(2189).png)
 
`patient-service` reçoit les notifications des deux instances avec le nouveau texte :
 
![Notifications reçues : Rendez-vous via Bus](screenshots/Screenshot%20(2190).png)
 
Dans RabbitMQ, les files des deux instances sont actives :
 
![Files des deux instances](screenshots/Screenshot%20(2191).png)
 
## Tests
 
| Test | Résultat attendu | Résultat |
|---|---|---|
| Eureka | `APPOINTMENT-SERVICE` UP (2), ports 8085 et 8086 | OK |
| Health des deux instances | `UP` | OK |
| Exchange `springCloudBus` dans RabbitMQ | Présent, 2 files liées | OK |
| Préfixe avant le Bus | Ancienne valeur sur les deux instances | OK |
| `POST /actuator/busrefresh` sur 8085 | 204 | OK |
| `/actuator/env/smartcare.notification.prefix` sur 8085 et 8086 | Nouvelle valeur sur les deux | OK |
| Nouveau rendez-vous sur chaque instance | Notification avec le nouveau préfixe | OK |
 
## Problème rencontré : file anonyme introuvable
 
Au premier démarrage avec le Bus, le log affichait en boucle `NOT_FOUND - no queue 'springCloudBus.anonymous.…'` (`QueuesNotAvailableException`) : le consommateur n'arrivait pas à utiliser la file anonyme créée pour le Bus.
 
**Solution :** donner à chaque instance un groupe nommé avec `spring.cloud.stream.bindings.springCloudBusInput.group=appointment-${server.port}`. Chaque instance utilise alors sa propre file durable, dont le nom contient son port.
 
---
 
# Ordre de démarrage
 
1. MongoDB, RabbitMQ et MySQL (pour `patient-service`)
2. Keycloak (8089)
3. Eureka Server (8761)
4. Config Server (8888), avant les services qui l'utilisent
5. Patient Service (8081)
6. Appointment Service (8085, puis une deuxième instance sur 8086 pour le Bus)
7. API Gateway (8080)
 
Le service peut aussi tourner dans un conteneur Docker (voir l'atelier 5) ou avec toute la pile en Docker Compose (voir le `README.md` du dossier `Backend`) à la place de l'exécution dans IntelliJ. Dans ce cas, ne pas lancer l'instance IntelliJ en même temps : les ports (8085, 8888, 8761…) seraient occupés.
 