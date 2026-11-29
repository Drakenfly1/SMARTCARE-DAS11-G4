# e-Prescription Service

Microservice 3 du projet **SmartCare** : gestion des ordonnances électroniques (création, émission, suivi des statuts, délivrance, expiration).

## Technologies

- Java 17, Spring Boot 3.4.5
- Spring Data JPA (PostgreSQL ou H2 selon le profil)
- Spring Cloud Netflix Eureka Client + LoadBalancer
- Resilience4j 2.2.0 (circuit breaker + fallback)
- RabbitMQ (pattern Outbox pour les événements)
- Spring Security (profil `secured`, OAuth2 Resource Server)
- Actuator, springdoc OpenAPI (Swagger UI)

## Structure

```
Backend/microservices/e-prescription-service/
├── pom.xml
├── mvnw / mvnw.cmd
└── src/main/java/com/smartcare/eprescription/
    ├── client/        PatientClient (appel à patient-service + circuit breaker)
    ├── config/        configuration du client HTTP
    ├── domain/        entités (Prescription, PrescriptionItem, statuts, Outbox...)
    ├── dto/           objets de requête et de réponse
    ├── exception/     exceptions métier
    ├── messaging/     RabbitMQ (OutboxPublisher, PharmacyEventListener)
    ├── repository/    repositories JPA
    ├── security/      configurations de sécurité
    ├── service/       logique métier, ExpirationJob
    └── web/           contrôleurs REST, InstanceHeaderFilter, gestion des erreurs
```

## Profils

| Profil | Usage |
|---|---|
| (défaut) | PostgreSQL sur `localhost:5432` |
| `h2` | Base H2 en mémoire, pratique pour les tests (chaque instance a sa propre base) |
| `secured` | Active la sécurité JWT |

## Démarrage

Prérequis : Eureka Server démarré sur le port `8761`.

```powershell
cd Backend\microservices\e-prescription-service
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
```

Le service écoute sur le port **8083** et s'enregistre dans Eureka sous le nom `E-PRESCRIPTION-SERVICE`.

Pour lancer une deuxième instance (test du load balancing) :

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2" "-Dspring-boot.run.jvmArguments=-Dserver.port=8093"
```

Sous IntelliJ : copier la configuration de lancement, ajouter `-Dserver.port=8093` dans les VM options et garder le profil `h2`.

## Endpoints principaux

| Méthode | Chemin | Description |
|---|---|---|
| `GET` | `/api/prescriptions` | Liste paginée des ordonnances |
| `POST` | `/api/prescriptions` | Création d'une ordonnance |
| `GET` | `/api/patients/{id}/prescriptions` | Ordonnances d'un patient |
| `GET` | `/health` | Santé du service |
| `GET` | `/actuator/circuitbreakers` | État des circuit breakers |
| `GET` | `/swagger-ui.html` | Documentation Swagger |

## API Gateway, load balancing et circuit breaker

Ce service participe aux tests de la partie « API Gateway dynamique & Circuit Breaker » du mini-projet.

### Identification de l'instance (`X-Served-By`)

Chaque réponse contient l'en-tête `X-Served-By: e-prescription-service:<port>` (ajouté par `InstanceHeaderFilter`), et la console affiche une ligne par requête reçue. Cela permet de prouver la répartition des requêtes entre deux instances.

### Circuit breaker sur `PatientClient`

L'appel à `patient-service` est protégé par un circuit breaker Resilience4j nommé `patientService`, avec une méthode de secours qui renvoie un `503` explicite. Un patient introuvable (`404`) reste une réponse normale et ne compte pas comme une panne.

La vérification du patient est désactivée par défaut. Pour l'activer :

```
-Dsmartcare.patient-check.enabled=true
```

Sans `patient-service` démarré, plusieurs `POST /api/prescriptions` renvoient d'abord le message de fallback, puis « Circuit breaker ouvert… ». L'état `OPEN` est visible sur `http://localhost:8083/actuator/circuitbreakers`.

### Scripts de test

Les scripts PowerShell se trouvent dans `scripts/` à la racine du dépôt. Ils interrogent la gateway sur `http://localhost:8080`.

| Script | Rôle |
|---|---|
| `scripts/test-loadbalancing.ps1` | 10 requêtes via la gateway, répartition par instance |
| `scripts/test-circuitbreaker.ps1` | Requêtes en boucle : `200` en fonctionnement normal, `503` avec `"fallback": true` quand le service est arrêté |

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-loadbalancing.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\test-circuitbreaker.ps1
```

### Procédure de test

1. Démarrer Eureka (`8761`).
2. Démarrer deux instances d'e-prescription (`8083` et `8093`, profil `h2`).
3. Démarrer la gateway en profil `dynamic`.
4. Vérifier sur `http://localhost:8761` que `E-PRESCRIPTION-SERVICE` affiche 2 instances.
5. Lancer `test-loadbalancing.ps1` : les requêtes alternent entre `:8083` et `:8093`.
6. Lancer `test-circuitbreaker.ps1` (réponses `200`), arrêter les deux instances, relancer le script (réponses `503` de fallback).
7. Redémarrer le service, attendre environ 15 à 30 secondes, relancer le script : retour à `200`.

Remarque : avec H2, chaque instance possède sa propre base en mémoire. Le test de répartition ne fait que lire une liste, ce qui est suffisant. Pour créer des ordonnances pendant la démonstration, utiliser PostgreSQL, partagé entre les instances.

## Captures d'écran

| # | Illustration | Fichier |
|---|---|---|
| 1 | Eureka : 2 instances de `E-PRESCRIPTION-SERVICE` | `screenshots/01-eureka-2-instances.png` |
| 2 | Répartition des requêtes entre les deux instances | `screenshots/02-load-balancing.png` |
| 3 | Circuit breaker et fallback (`503`, `"fallback": true`) | `screenshots/03-circuit-breaker-fallback.png` |

<!-- Une fois les images ajoutées dans le dépôt, les afficher ainsi :
![Eureka](../../../screenshots/01-eureka-2-instances.png)
-->

## Dépannage

- **`Connection to localhost:5432 refused`** : le profil `h2` n'est pas actif.
- **`NoClassDefFoundError` au démarrage sur Resilience4j** : conflit de versions, garder `resilience4j-spring-boot3` en `2.2.0`, aligné sur Spring Cloud.
- **Une seule instance dans Eureka** : attendre environ 30 secondes et rafraîchir la page.

## Équipe

Projet SmartCare (DAS11-G4) : microservice 3, e-Prescription.
