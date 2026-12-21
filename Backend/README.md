# SmartCare Backend : Docker Compose

Backend du projet **SmartCare** (Smart Hospital), lancé en une seule commande avec Docker Compose.

**Équipe : TuniTech (DAS11-G4)**
- Lyna Moujahed
- Mouhamed Ayoub Hajri
- Ayoub Maatoug
- Tenkwa Njanda P

# Objectif

Décrire toute l'application multi-conteneurs dans un fichier `docker-compose.yml`, la lancer localement avec `docker compose up`, publier les images sur Docker Hub, puis la relancer sur une machine distante (KillerCoda).

---

# 1. Architecture conteneurisée

Huit conteneurs, dont quatre construits à partir de notre code et quatre images officielles.

| Service | Image | Port hôte | Port conteneur | Rôle |
|---|---|---|---|---|
| eureka-server | `lynamoujahed/smartcare-eureka:1.0` | 8761 | 8761 | Découverte de services |
| gateway | `lynamoujahed/smartcare-gateway:1.0` | 8080 | 8080 | Point d'entrée unique, Circuit Breaker, contrôle des jetons |
| appointment-service | `lynamoujahed/appointment-service:1.0` | 8085 | 8085 | Rendez-vous et médecins (MongoDB) |
| patient-service | `lynamoujahed/smartcare-patient:1.0` | 8081 | 8081 | Patients (MySQL) et consommateur RabbitMQ |
| keycloak | `quay.io/keycloak/keycloak:26.8.3` | 8089 | 8089 | Authentification OAuth 2.0 |
| mongo | `mongo:7` | 27018 | 27017 | Base de `appointment-service` |
| mysql | `mysql:8.0` | 3307 | 3306 | Base de `patient-service` |
| rabbitmq | `rabbitmq:3-management` | 15673 (console) | 15672 | Messages entre les services |

Les ports hôte 27018, 3307 et 15673 sont différents des ports habituels, pour ne pas entrer en conflit avec MongoDB, MySQL et RabbitMQ installés sur le PC.

```mermaid
flowchart LR
    Client["Postman / navigateur"] --> GW["gateway :8080"]
    GW --> AP["appointment-service :8085"]
    GW --> PA["patient-service :8081"]
    AP --> MG[("mongo")]
    PA --> MY[("mysql")]
    AP -- "OpenFeign" --> PA
    AP -- "message" --> RB{{"rabbitmq"}}
    RB -- "message" --> PA
    GW -. "enregistrement" .-> EU["eureka-server :8761"]
    AP -. "enregistrement" .-> EU
    PA -. "enregistrement" .-> EU
    GW -. "clés JWT" .-> KC["keycloak :8089"]
    AP -. "clés JWT" .-> KC
```

---

# 2. Prérequis

- Docker Desktop démarré (Engine running)
- JDK 17 pour construire les jars
- Les services locaux qui utilisent les mêmes ports doivent être arrêtés : Eureka (8761), gateway (8080), appointment-service (8085), patient-service (8081) et Keycloak (8089)

---

# 3. Construire les jars

Chaque Dockerfile copie un jar déjà construit. Il faut donc lancer Maven avant `docker compose`, dans le dossier de chaque service (celui qui contient `pom.xml`) :

```
mvnw.cmd clean package -DskipTests
```

| Service | Dossier | Jar généré |
|---|---|---|
| Eureka | `eureka-server` | `eureka-server-0.0.1-SNAPSHOT.jar` |
| Gateway | `gateway` | `api-gateway-0.0.1-SNAPSHOT.jar` |
| Patient | `microservices/patient-service` | `patient-service-0.0.1-SNAPSHOT.jar` |
| Appointment | `microservices/appointment-service/appointment-serviceMangodb` | `appointment-serviceMangodb-0.0.1-SNAPSHOT.jar` |

`-DskipTests` évite que les tests essaient de joindre MongoDB, RabbitMQ ou Keycloak.

---

# 4. Les Dockerfiles

Un Dockerfile par microservice, à côté de son `pom.xml`. Les trois nouveaux suivent le modèle du chapitre 8 :

```dockerfile
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY target/*.jar app.jar
EXPOSE 8761
ENTRYPOINT ["java", "-jar", "app.jar"]
```

Seul le port d'`EXPOSE` change : 8761 pour Eureka, 8080 pour la gateway, 8081 pour patient-service. Le Dockerfile d'`appointment-service` est celui de l'atelier précédent (Atelier 5).

Chaque dossier contient aussi un `.dockerignore` :

```
.git
.idea
*.iml
```

Le dossier `target` n'est pas ignoré, car le Dockerfile en a besoin.

---

# 5. Le fichier docker-compose.yml

Le fichier est à la racine de `Backend`.

```yaml
services:
  mongo:
    image: mongo:7
    container_name: mongo
    ports:
      - "27018:27017"
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      retries: 5

  mysql:
    image: mysql:8.0
    container_name: mysql
    restart: unless-stopped
    ports:
      - "3307:3306"
    environment:
      - MYSQL_ROOT_PASSWORD=root
      - MYSQL_DATABASE=patient_db
    volumes:
      - mysql_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-proot"]
      interval: 10s
      retries: 10

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    ports:
      - "15673:15672"
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "-q", "ping"]
      interval: 10s
      retries: 6

  keycloak:
    image: quay.io/keycloak/keycloak:26.8.3
    container_name: keycloak
    command: start-dev --http-port=8089 --import-realm
    environment:
      - KC_BOOTSTRAP_ADMIN_USERNAME=admin
      - KC_BOOTSTRAP_ADMIN_PASSWORD=admin
      - KC_HOSTNAME_STRICT=false
    ports:
      - "8089:8089"
    volumes:
      - ./keycloak/import:/opt/keycloak/data/import

  eureka-server:
    build: ./eureka-server
    image: lynamoujahed/smartcare-eureka:1.0
    container_name: eureka-server
    ports:
      - "8761:8761"

  appointment-service:
    build: ./microservices/appointment-service/appointment-serviceMangodb
    image: lynamoujahed/appointment-service:1.0
    container_name: appointment-service
    ports:
      - "8085:8085"
    depends_on:
      mongo:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
      eureka-server:
        condition: service_started
      keycloak:
        condition: service_started
    environment:
      - SPRING_DATA_MONGODB_URI=mongodb://mongo:27017/appointment_db
      - EUREKA_CLIENT_SERVICEURL_DEFAULTZONE=http://eureka-server:8761/eureka
      - SPRING_RABBITMQ_HOST=rabbitmq
      - SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://keycloak:8089/realms/SmartCare_Realm/protocol/openid-connect/certs

  patient-service:
    build: ./microservices/patient-service
    image: lynamoujahed/smartcare-patient:1.0
    container_name: patient-service
    ports:
      - "8081:8081"
    depends_on:
      mysql:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
      eureka-server:
        condition: service_started
    environment:
      - PATIENT_DB_URL=jdbc:mysql://mysql:3306/patient_db?createDatabaseIfNotExist=true&serverTimezone=UTC
      - PATIENT_DB_USERNAME=root
      - PATIENT_DB_PASSWORD=root
      - EUREKA_CLIENT_SERVICEURL_DEFAULTZONE=http://eureka-server:8761/eureka
      - SPRING_RABBITMQ_HOST=rabbitmq

  gateway:
    build: ./gateway
    image: lynamoujahed/smartcare-gateway:1.0
    container_name: gateway
    ports:
      - "8080:8080"
    depends_on:
      eureka-server:
        condition: service_started
      keycloak:
        condition: service_started
      appointment-service:
        condition: service_started
      patient-service:
        condition: service_started
    environment:
      - EUREKA_URL=http://eureka-server:8761/eureka/
      - SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://keycloak:8089/realms/SmartCare_Realm/protocol/openid-connect/certs

volumes:
  mongo_data:
  mysql_data:
```

## Points importants

| Élément | Explication |
|---|---|
| `build` et `image` | `build` donne le dossier du Dockerfile, `image` le nom sous lequel l'image est publiée sur Docker Hub (`compte/nom:version`) |
| Noms de services | Dans le réseau Compose, le nom du service est son adresse : `mongo:27017`, `mysql:3306`, `rabbitmq`, `eureka-server:8761`. Le code Java ne change pas, seules les adresses passent de `localhost` aux noms de services |
| Variables d'environnement | `SPRING_DATA_MONGODB_URI`, `SPRING_RABBITMQ_HOST`, `EUREKA_CLIENT_SERVICEURL_DEFAULTZONE` remplacent les valeurs de `application.properties`. `PATIENT_DB_URL` et `EUREKA_URL` sont lues directement par les `application.properties` de patient-service et de la gateway |
| `healthcheck` et `service_healthy` | `depends_on` seul attend que le conteneur démarre, pas que la base accepte les connexions. Sans cela, `appointment-service` s'arrêterait au démarrage, car il crée un index unique MongoDB |
| Volumes `mongo_data` et `mysql_data` | Les données survivent à `docker compose down`. Seul `docker compose down -v` les supprime |
| Ports publiés | `hôte:conteneur`. Entre conteneurs, on utilise toujours le port du conteneur |

## Deux adresses pour Keycloak

| Propriété | Valeur | Rôle |
|---|---|---|
| `issuer-uri` (dans `application.properties`) | `http://localhost:8089/realms/SmartCare_Realm` | Doit correspondre au champ `iss` des jetons, obtenus depuis le PC (Postman) |
| `JWK_SET_URI` (variable d'environnement) | `http://keycloak:8089/realms/SmartCare_Realm/protocol/openid-connect/certs` | Adresse à laquelle les services téléchargent les clés, depuis le réseau Docker |

---

# 6. Keycloak : importer le realm

Le realm `SmartCare_Realm` (client `appointment-service`, rôles `admin`, `user`, `doctor`, utilisateurs `ahmed`, `amine`, `sara`) est configuré dans le Keycloak local. On l'exporte, puis le conteneur le charge au démarrage grâce à `--import-realm`.

## Export (Keycloak local arrêté)

```
set "JAVA_HOME=C:\Users\Lyna\.jdks\jbr-17.0.14"
set "PATH=%JAVA_HOME%\bin;%PATH%"
kc.bat export --realm SmartCare_Realm --users same_file --file SmartCare_Realm-export.json
```

`--users same_file` met les utilisateurs dans le même fichier que le realm. Avec une autre valeur pour un export dans un fichier, Keycloak refuse la commande.

## Import

Le fichier est copié dans `Backend/keycloak/import/`. Ce dossier est monté dans le conteneur (`/opt/keycloak/data/import`), et Keycloak l'importe au premier démarrage.

Ce fichier contient le secret du client et les mots de passe hachés des utilisateurs. Il est exclu de Git :

```
Backend/keycloak/import/
```

Pour récupérer le projet sur une autre machine, il faut donc refaire l'export ci-dessus, ou demander le fichier à l'équipe.

---

# 7. Lancement en local

Depuis le dossier `Backend` :

```
docker compose up --build -d
docker compose ps
```

Le premier lancement dure plusieurs minutes (téléchargement des images). Les services apparaissent dans Eureka au fur et à mesure, car un client Eureka réessaie de s'enregistrer tant que le serveur n'est pas prêt.

![docker compose ps : les conteneurs du projet](screenshots/Screenshot%20(2142).png)

![docker images : les images du projet](screenshots/Screenshot%20(2141).png)

## Vérification dans Eureka

Page http://localhost:8761 : les trois services Spring sont enregistrés et en statut UP.

![Eureka : APPOINTMENT-SERVICE, PATIENT-SERVICE et SMARTCARE-API-GATEWAY](screenshots/Screenshot%20(2140).png)

## Interfaces utiles

| URL | Contenu |
|---|---|
| http://localhost:8761 | Eureka |
| http://localhost:8080 | Gateway (jeton obligatoire) |
| http://localhost:8089 | Console Keycloak (admin / admin) |
| http://localhost:15673 | Console RabbitMQ (guest / guest) |

---

# 8. Scénario de test à travers la gateway

Les bases sont neuves et vides : les données sont recréées par l'API. Le jeton s'obtient auprès du Keycloak du conteneur (`POST http://localhost:8089/realms/SmartCare_Realm/protocol/openid-connect/token`) et dure 5 minutes.

| Requête (port 8080) | Jeton | Résultat attendu |
|---|---|---|
| `GET /api/appointments` | aucun | 401 |
| `GET /api/appointments` | ahmed | 200 avec `[]` |
| `POST /api/doctors` | ahmed | 201 |
| `POST /api/patients` | ahmed | 201 |
| `POST /api/appointments` | ahmed | 201, statut `SCHEDULED` |

La création du rendez-vous traverse toute l'architecture : la gateway (jeton), Eureka (adresse du service), OpenFeign (vérification du patient dans patient-service), MongoDB (enregistrement) et RabbitMQ (notification).

## Notification RabbitMQ

Après la création du rendez-vous, `patient-service` reçoit le message et l'affiche dans ses logs (`docker compose logs patient-service`) :

![Notification reçue par patient-service](screenshots/Screenshot%20(2144).png)

---

# 9. Publication sur Docker Hub

```
docker login
docker compose build
docker compose push eureka-server appointment-service patient-service gateway
```

Seules les quatre images construites par l'équipe sont publiées. MongoDB, MySQL, RabbitMQ et Keycloak sont des images officielles déjà disponibles sur un registre.

| Dépôt Docker Hub | Tag |
|---|---|
| `lynamoujahed/smartcare-eureka` | 1.0 |
| `lynamoujahed/smartcare-gateway` | 1.0 |
| `lynamoujahed/smartcare-patient` | 1.0 |
| `lynamoujahed/appointment-service` | 1.0 (et v1.0 de l'atelier précédent) |

Les dépôts sont publics, pour que KillerCoda puisse télécharger les images sans être connecté.

![Dépôts publics sur Docker Hub](screenshots/Screenshot%20(2143).png)

---

# 10. Exécution sur KillerCoda

KillerCoda (Playgrounds, Ubuntu) est une machine distante temporaire de 60 minutes. Elle n'a ni notre code ni nos images : tout est téléchargé depuis Docker Hub.

## Fichier utilisé

On retire donc toutes les lignes `build`. Comme le playground gratuit est limité en mémoire, on lance une version allégée : Eureka, MongoDB, RabbitMQ, `appointment-service` et la gateway. La mémoire de chaque application Java est limitée avec `JAVA_TOOL_OPTIONS`.

```yaml
services:
  mongo:
    image: mongo:7
    container_name: mongo
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      retries: 5

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "-q", "ping"]
      interval: 10s
      retries: 6

  eureka-server:
    image: lynamoujahed/smartcare-eureka:1.0
    container_name: eureka-server
    ports:
      - "8761:8761"
    environment:
      - JAVA_TOOL_OPTIONS=-Xmx200m -XX:TieredStopAtLevel=1

  appointment-service:
    image: lynamoujahed/appointment-service:1.0
    container_name: appointment-service
    ports:
      - "8085:8085"
    depends_on:
      mongo:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
    environment:
      - JAVA_TOOL_OPTIONS=-Xmx256m -XX:TieredStopAtLevel=1
      - SPRING_DATA_MONGODB_URI=mongodb://mongo:27017/appointment_db
      - EUREKA_CLIENT_SERVICEURL_DEFAULTZONE=http://eureka-server:8761/eureka
      - SPRING_RABBITMQ_HOST=rabbitmq

  gateway:
    image: lynamoujahed/smartcare-gateway:1.0
    container_name: gateway
    ports:
      - "8080:8080"
    environment:
      - JAVA_TOOL_OPTIONS=-Xmx256m -XX:TieredStopAtLevel=1
      - EUREKA_URL=http://eureka-server:8761/eureka/
```

![Fichier docker-compose.yml sur KillerCoda](screenshots/Screenshot%20(2139).png)

## Commandes

Docker Compose n'est pas installé par défaut sur le playground :

```
apt-get update
apt-get install -y docker-compose-v2
docker compose pull
```

Les conteneurs sont démarrés par étapes, pour laisser Eureka s'initialiser seul :

```
docker compose up -d eureka-server
until curl -s -o /dev/null http://localhost:8761; do sleep 5; done; echo "Eureka ready"
docker compose up -d mongo rabbitmq
docker compose up -d appointment-service gateway
docker ps
```

![docker ps sur KillerCoda : 5 conteneurs](screenshots/Screenshot%20(2138).png)

## Résultat

Le port 8761 est ouvert avec **Traffic / Ports**. La page Eureka du cloud liste les deux services démarrés à partir des images téléchargées sur Docker Hub.

![Eureka sur KillerCoda](screenshots/Screenshot%20(2137).png)

---

# 11. Problèmes rencontrés

| Problème | Cause | Solution |
|---|---|---|
| `kc.bat export` refusé avec `--users realm_file` | Pour un export dans un fichier, Keycloak n'accepte que `same_file` | `--users same_file` |
| 502 Bad Gateway sur KillerCoda | Huit conteneurs démarrés ensemble sur une petite machine : Eureka a mis environ 70 secondes à s'initialiser | Démarrer Eureka seul, attendre sa réponse, puis lancer les autres services |
| Terminal KillerCoda bloqué | Mémoire et CPU saturés (deux bases, RabbitMQ, Keycloak et quatre applications Java) | Version allégée, sans Keycloak, MySQL ni patient-service, avec une limite de mémoire par application Java |
| `docker compose` introuvable sur KillerCoda | Chaque nouveau playground est vide | `apt-get install -y docker-compose-v2` |

---

# 12. Sécurité

- Les mots de passe du fichier (`root`, `admin`, `guest`) sont réservés au développement et aux ateliers. Ils ne doivent pas servir en production.
- Le fichier d'export du realm (`Backend/keycloak/import/`) n'est jamais versionné.
- Aucun jeton, secret de client ou mot de passe Docker Hub ne figure dans le dépôt.

---
# 13. Configuration centralisée avec Spring Cloud Config

## Objectif

Sortir la configuration d'`appointment-service` de son jar et la centraliser dans un dépôt Git versionné, servi par un **Config Server**. Une modification de configuration ne demande plus de reconstruire ni de redémarrer le service.

- Dépôt de configuration : https://github.com/LynaMoujahed/smartcare-config
- Image Docker : `lynamoujahed/smartcare-config:1.0`

## Architecture

| Élément | Rôle | Port |
|---|---|---|
| config-server | Sert la configuration (`@EnableConfigServer`) | 8888 |
| smartcare-config (GitHub) | Dépôt qui contient les fichiers `.properties` | — |
| appointment-service | Client : lit sa configuration au démarrage | 8085 |

```mermaid
flowchart LR
    GH[("GitHub : smartcare-config")] -- "lit" --> CS["config-server :8888"]
    AP["appointment-service :8085"] -- "GET /appointment-service/{profil}" --> CS
```

patient-service et la gateway gardent leurs variables d'environnement : ce sont les projets de nos coéquipiers.

## Le projet config-server

Un projet Spring Boot de plus, dans `Backend/config-server` :

- dépendances : `spring-cloud-config-server` et `spring-boot-starter-actuator`
- classe principale annotée `@SpringBootApplication` et `@EnableConfigServer`
- port 8888

Il a d'abord été testé avec le backend **native** (fichiers dans le classpath du jar), puis basculé sur le backend **Git**.

![Config Server démarré : /actuator/health](screenshots/Screenshot%20(2149).png)

Le serveur répond en HTTP : `/{application}/{profil}` renvoie les sources de configuration, la plus prioritaire en premier. En backend native, appointment-service reçoit deux sources :

![Backend native : /appointment-service/default](screenshots/Screenshot%20(2150).png)

## Le dépôt smartcare-config

Les fichiers sont à la racine du dépôt. Le nom du fichier doit correspondre exactement à `spring.application.name` du client, et le fichier le plus précis l'emporte.

| Fichier | Lu par |
|---|---|
| `application.properties` | tous les clients (Eureka, RabbitMQ, Actuator) |
| `application-docker.properties` | tous les clients en profil `docker` |
| `appointment-service.properties` | appointment-service |
| `appointment-service-docker.properties` | appointment-service en profil `docker` |

Le serveur est configuré pour lire ce dépôt :

```properties
spring.application.name=config-server
server.port=8888
spring.cloud.config.server.git.uri=https://github.com/LynaMoujahed/smartcare-config
spring.cloud.config.server.git.default-label=main
spring.cloud.config.server.git.clone-on-start=true
management.endpoints.web.exposure.include=health,info
```

Avec le backend Git, la réponse contient la branche `main` et le code du dernier commit (`version`). Les sources sont des fichiers du dépôt GitHub :

![Backend Git : /appointment-service/default](screenshots/Screenshot%20(2164).png)

## Connecter appointment-service

La dépendance `spring-cloud-starter-config` est ajoutée au `pom.xml`. Le `application.properties` local est réduit à deux lignes :

```properties
spring.application.name=appointment-service
spring.config.import=optional:configserver:http://localhost:8888
```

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

## Rafraîchissement à chaud

Le texte de la notification RabbitMQ n'est plus écrit dans le code. C'est la propriété `smartcare.notification.prefix`, lue dans `AppointmentProducer` avec `@Value` et `@RefreshScope` :

```java
@Service
@RefreshScope
public class AppointmentProducer {
 
    @Value("${smartcare.notification.prefix:New appointment}")
    private String prefix;
 
    public void sendNotification(String details) {
        String message = prefix + ": " + details;
        rabbitTemplate.convertAndSend(RabbitMQConfig.APPOINTMENT_QUEUE, message);
        System.out.println("Notification sent to RabbitMQ: " + message);
    }
}
```

Le contrôleur n'ajoute plus « New appointment : » lui-même. Le service est démarré une seule fois et n'est jamais redémarré pendant la démonstration.

**1. Avant.** La notification porte le préfixe d'origine, `New appointment` :

![Avant : New appointment](screenshots/Screenshot%20(2161).png)

**2. Modification de la valeur** (`Rendez-vous confirme`) puis `POST /actuator/refresh`. La réponse liste la clé modifiée :

![Réponse de /actuator/refresh](screenshots/Screenshot%20(2162).png)

**3. Après.** Un nouveau rendez-vous utilise le nouveau texte, sans redémarrage :

![Après : Rendez-vous confirme](screenshots/Screenshot%20(2163).png)

## Le même scénario avec Git

Une fois la configuration dans GitHub, il suffit de faire un commit, sans redémarrer ni le Config Server ni appointment-service :

1. Commit sur GitHub : le préfixe passe de `Rendez-vous confirme` à `Rendez-vous via GitHub`.

![Commit sur le dépôt smartcare-config](screenshots/Screenshot%20(2167).png)

2. `POST /actuator/refresh` (réponse `["smartcare.notification.prefix"]`).
3. Le nouveau rendez-vous affiche le texte du commit :

![Rendez-vous via GitHub](screenshots/Screenshot%20(2166).png)

## Profil docker

Dans Docker, les adresses changent : `mongo`, `rabbitmq`, `eureka-server` et `keycloak` remplacent `localhost`. Elles sont écrites une seule fois, dans les fichiers du profil `docker` du dépôt. Avec `/appointment-service/docker`, le serveur renvoie quatre sources, de la plus précise à la plus générale :

1. `appointment-service-docker.properties`
2. `appointment-service.properties`
3. `application-docker.properties`
4. `application.properties`

![Profil docker : 4 sources](screenshots/Screenshot%20(2168).png)

L'`issuer-uri` reste `http://localhost:8089/...` dans `appointment-service.properties`, car c'est l'adresse écrite dans les jetons. Seule l'adresse de téléchargement des clés change en Docker (`jwk-set-uri` vers `keycloak:8089`).

## Docker Compose

Le service `config-server` est ajouté au fichier, avec un healthcheck :

```yaml
  config-server:
    build: ./config-server
    image: lynamoujahed/smartcare-config:1.0
    container_name: config-server
    ports:
      - "8888:8888"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8888/actuator/health"]
      interval: 10s
      retries: 12
      start_period: 30s
```

`appointment-service` n'a plus que deux variables d'environnement et attend que le Config Server soit `healthy` :

```yaml
  appointment-service:
    # build, image et ports : inchangés
    depends_on:
      config-server:
        condition: service_healthy
      mongo:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
      eureka-server:
        condition: service_started
      keycloak:
        condition: service_started
    environment:
      - SPRING_CONFIG_IMPORT=optional:configserver:http://config-server:8888
      - SPRING_PROFILES_ACTIVE=docker
```

Le `depends_on` avec `service_healthy` garantit que le serveur est prêt avant le client. Ainsi, avec `optional:`, le service ne démarre pas sans sa configuration.

Le Dockerfile de config-server suit le même modèle que les autres services (port 8888). Son jar est construit avec Maven (`clean` puis `package`).

## Test dans Docker

La requête passe par la gateway (port 8080) avec un jeton, et le rendez-vous est créé (201) :

![POST /api/appointments à travers la gateway](screenshots/Screenshot%20(2169).png)

`appointment-service` envoie la notification avec le texte venu du Config Server, après un nouveau changement de préfixe sur GitHub et un `POST /actuator/refresh` (`Rendez-vous en Docker`) :

![Notification envoyée par appointment-service](screenshots/Screenshot%20(2170).png)

`patient-service` la reçoit via RabbitMQ :

![Notification reçue par patient-service](screenshots/Screenshot%20(2171).png)

## Priorité des sources

Ligne de commande > variables d'environnement > Config Server (fichier le plus précis d'abord) > `application.properties` local.

Une variable d'environnement oubliée dans le compose masquerait donc la valeur du dépôt. C'est pourquoi `appointment-service` n'en garde que deux dans le compose.

## Problèmes rencontrés

| Problème | Cause | Solution |
|---|---|---|
| Config Server en échec : « You need to configure a uri for the git repository » | Le `application.properties` du serveur contenait les deux lignes du client (port 8080, nom `appointment-service`, pas de profil `native`) | Restaurer le fichier du serveur : nom `config-server`, port 8888, profil `native` |
| Valeurs masquées (`******`) dans `/actuator/env` | Spring Boot 3 masque les valeurs par défaut | `management.endpoint.env.show-values=ALWAYS` (démonstration uniquement) |
| Changement de fichier invisible en backend native | Les fichiers sont dans le classpath du jar : il faut redémarrer le serveur | Passage au backend Git |

## Limites et sécurité

- Le dépôt `smartcare-config` est public : il ne contient que des valeurs de développement (`guest/guest`, adresses locales), aucun secret réel.
- Le secret du client Keycloak et les mots de passe réels restent hors du dépôt.
- `show-values=ALWAYS` n'est à utiliser que pour une démonstration.
- patient-service et la gateway n'utilisent pas encore le Config Server (projets des coéquipiers).
- L'image `smartcare-config` est construite pour Docker Compose en local. Elle n'est pas exécutée sur KillerCoda, dont la version allégée est restée sans Config Server.
# Conclusion

- Une seule commande démarre tout le système : `docker compose up --build -d`.
- Les services se joignent par leur nom dans le réseau Compose, et les variables d'environnement évitent de reconstruire les images pour changer une adresse.
- Les images publiées sur Docker Hub permettent de relancer l'application sur une autre machine sans le code source.
- Le test sur KillerCoda prouve que les images se téléchargent, démarrent et s'enregistrent dans Eureka. Le test complet, avec les deux bases, Keycloak et les jetons, est fait en local.

## Ordre de démarrage manuel (sans Docker)

Pour lancer les services dans IntelliJ, sans Docker :

1. MongoDB, MySQL et RabbitMQ
2. Keycloak (8089)
3. Eureka Server (8761)
4. patient-service (8081)
5. appointment-service (8085)
6. API Gateway (8080)
