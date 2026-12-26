# e-prescription-service (SmartCare)

Microservice de gestion des ordonnances électroniques. Projet SmartCare, équipe TuniTech (DAS11-G4).

## Ce que j'ai fait

- **API REST** des ordonnances : brouillon, médicaments, émission, annulation, historique (Spring Boot, PostgreSQL).
- **Communication synchrone** : appel à `patient-service` avec OpenFeign et circuit breaker.
- **Communication asynchrone** : publication d’événements dans RabbitMQ à l’émission et à l’annulation.
- **Découverte** avec Eureka et accès par l’API Gateway.
- **Sécurité** avec Keycloak (jeton JWT et rôles).
- **Swagger** avec bouton *Authorize*.
- **Docker** : Dockerfile et ajout du service et de PostgreSQL au docker-compose de l’équipe.
- **Frontend Angular** : page *Prescriptions* et section ordonnances sur l’accueil.

La base du projet (docker-compose, Gateway, Keycloak, frontend des rendez-vous) vient du travail de Lyna Moujahed.

## Lancement

Depuis le dossier `Backend`, construire les jars (`clean package -DskipTests`) de `eureka-server`, `config-server`, `gateway`, `patient-service`, `appointment-service` et `e-prescription-service`, puis :

```bash
docker compose up -d --build
```

| Interface | Adresse |
|---|---|
| Frontend | http://localhost:4200 |
| Swagger | http://localhost:8083/swagger-ui.html |
| Gateway | http://localhost:8080 |
| Eureka | http://localhost:8761 |
| Keycloak | http://localhost:8089 |
| RabbitMQ | http://localhost:15673 |

## Rôles

Rôles du client `appointment-service`, realm `SmartCare_Realm`.

| Rôle | Droits sur les ordonnances |
|---|---|
| `admin` | lire, créer, modifier **les siennes** |
| `pharmacien` | lire, créer, modifier **les siennes** |
| `doctor` | lire, créer, modifier **les siennes** |
| `user` | lire seulement |

La suppression et la modification du contenu sont possibles uniquement en `DRAFT`.
Le rôle `pharmacien` et son utilisateur sont à créer dans Keycloak sur chaque nouveau poste.

## Cycle de vie

`DRAFT` → `ISSUED` → `DISPENSED` ou `EXPIRED`. Une ordonnance `DRAFT` ou `ISSUED` peut passer à `CANCELLED`.

## Principaux endpoints

| Méthode | Chemin | Rôle |
|---|---|---|
| GET / POST | `/api/prescriptions` | lister / créer |
| GET / PUT / DELETE | `/api/prescriptions/{id}` | consulter / modifier / supprimer |
| POST | `/api/prescriptions/{id}/issue` | émettre |
| POST | `/api/prescriptions/{id}/cancel` | annuler |
| GET | `/api/prescriptions/{id}/patient` | patient (appel synchrone) |
| GET | `/api/prescriptions/{id}/history` | historique |

## Captures

### Images Docker construites
![Images construites](docs/captures/images-construites.png)

### Conteneurs en cours d’exécution
![Conteneurs](docs/captures/docker-conteneurs.png)

### Swagger : autorisation avec le jeton
![Authorize](docs/captures/swagger-authorize.png)

### Swagger : création d’une ordonnance (201)
![Création](docs/captures/swagger-creation.png)

### Swagger : consultation par id (200)
![Consultation](docs/captures/swagger-get-id.png)

### Frontend : liste et formulaire des ordonnances (admin)
![Page Prescriptions](docs/captures/frontend-ordonnances.png)

### Frontend : connexion avec le rôle pharmacien
![Accueil pharmacien](docs/captures/accueil-pharmacien.png)

## Limites

- Ce service utilise sa configuration locale, pas le Config Server.
- `pharmacy-service` n’est pas dans le docker-compose : le passage automatique à `DISPENSED` n’est pas démontré.
- Les captures ne montrent pas encore l’appel synchrone ni les messages RabbitMQ.
