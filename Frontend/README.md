# SmartCare : Frontend

Interface web de la plateforme hospitalière SmartCare, développée avec Angular 21.
Elle communique avec les microservices à travers l’API Gateway et utilise Keycloak pour l’authentification.

## Fonctionnalités

- Page d’accueil animée
- Connexion et inscription avec un thème Keycloak personnalisé (client public, PKCE)
- Approbation des nouveaux comptes par un administrateur
- Liste des rendez-vous avec les noms des patients et des médecins
- Prise de rendez-vous avec les créneaux libres du médecin
- Confirmation, clôture, annulation et suppression selon le rôle
- Interface dédiée au médecin

À venir : patients, prescriptions, médicaments et stocks, statistiques.

## Rôles

| Rôle | Accès |
|---|---|
| admin | Tous les rendez-vous, ajout, confirmation, clôture, annulation, suppression |
| user | Tous les rendez-vous, ajout, annulation |
| doctor | Ses rendez-vous, confirmation, clôture, annulation |
| sans rôle | Page d’accueil et message d’attente d’approbation |

## Technologies

Angular 21, keycloak-js, Nginx, Docker Compose, Keycloak 26.8.3

## Lancement avec Docker

Prérequis : les fichiers `.jar` des services sont construits (`mvn clean package -DskipTests`) et le fichier du realm est placé dans `Backend/keycloak/import` (non versionné, car il contient des secrets).

    cd Backend
    docker compose up -d --build

| Service | Adresse |
|---|---|
| Application | http://localhost:4200 |
| API Gateway | http://localhost:8080 |
| Keycloak | http://localhost:8089 |
| Eureka | http://localhost:8761 |

## Lancement en développement

    cd Frontend/smartcare-frontend
    npm install
    ng serve -o

Le port 4200 doit être libre : `docker compose stop frontend`.

## Captures d’écran

### Page d’accueil
![Accueil](screenshots/Screenshot%20%282208%29.png)

### Connexion
![Connexion](screenshots/Screenshot%20%282205%29.png)

### Inscription
![Inscription](screenshots/Screenshot%20%282206%29.png)

### Compte en attente d’approbation
![Attente](screenshots/Screenshot%20%282212%29.png)

### Accueil de l’administrateur
![Accueil admin](screenshots/Screenshot%20%282209%29.png)

### Liste des rendez-vous (admin)
![Rendez-vous](screenshots/Screenshot%20%282210%29.png)

### Nouveau rendez-vous
![Nouveau rendez-vous](screenshots/Screenshot%20%282211%29.png)

### Espace médecin
![Médecin](screenshots/Screenshot%20%282207%29.png)