# SmartCare Backend — branche Pharmacy

Structure alignée sur la branche `microserv2-appointmentService` (Docker Compose, Dockerfiles, Keycloak, Config Server et wrappers Maven). Les sources des autres microservices, les routes du Gateway et les autorisations de Pharmacy restent inchangées.

## Arborescence

```text
Backend/
├── docker-compose.yml
├── .env.example
├── config-server/
├── eureka-server/
├── gateway/
├── keycloak/
│   ├── import/                 # export local privé, pas de JSON versionné
│   └── themes/smartcare/
└── microservices/
    ├── appointment-service/    # conservé
    ├── e-prescription-service/ # conservé
    ├── patient-service/        # conservé
    ├── pharmacy-service/
    │   ├── Dockerfile
    │   ├── pom.xml
    │   ├── mvnw / mvnw.cmd
    │   └── src/
    └── smart-service/          # conservé
```

## 1. Lancement avec Docker Compose (développement local)

Prérequis : Docker Desktop avec Compose v2, Java 17 et accès aux registres Maven/NPM/Docker. Arrêter les applications locales qui emploient les mêmes ports. Les volumes Docker sont séparés de la base MongoDB locale : les données existantes ne sont pas migrées automatiquement.

Depuis `Backend` :

```powershell
Copy-Item .env.example .env
notepad .env
```

Remplacer les deux mots de passe d'exemple par des mots de passe locaux. Déposer un export privé de votre realm de test `SmartCare_Realm` dans `keycloak/import/` (voir [instructions](keycloak/import/README.md)). Sans export, il faut créer les clients, les rôles, les utilisateurs de test et les mappers d'audience dans la console Keycloak avant de s'authentifier. Aucun utilisateur ni secret d'un autre service n'est importé depuis Git.

Construire les jars comme sur la branche Appointment. Avec PowerShell, depuis `Backend` :

```powershell
foreach ($module in @('eureka-server', 'gateway', 'config-server', 'microservices/pharmacy-service')) {
    Push-Location $module
    try {
        .\mvnw.cmd clean package -DskipTests
        if ($LASTEXITCODE -ne 0) { throw "Build failed: $module" }
    } finally {
        Pop-Location
    }
}
```

Les tests sont à lancer séparément avec `mvnw.cmd test` ; les Dockerfiles copient les jars construits par Maven.

```powershell
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

## 2. Services et ports

| Service | Port hôte | Port conteneur | État dans cette branche |
|---|---:|---:|---|
| MongoDB 8.0 | 27018 | 27017 | Replica set mono-nœud pour les transactions |
| Keycloak | 9090 | 9090 | Realm local à importer/configurer |
| Eureka | 8761 | 8761 | Découverte |
| Config Server | 8888 | 8888 | Serveur prêt à configurer, client Pharmacy non raccordé |
| Pharmacy Service | 8001 | 8074 | API métier |
| Gateway | 8000 | 8080 | Routes dynamiques et sécurité JWT existantes |
| Frontend | 4200 | 80 | Interface Angular via Nginx |
| RabbitMQ (profil messaging) | 5673 / 15673 | 5672 / 15672 | Infrastructure optionnelle, pas de producteur/consommateur Pharmacy |

Le réseau Docker utilise les noms des services : `mongo`, `keycloak`, `eureka-server`, `gateway`. Le JWT reste émis par `http://localhost:9090/realms/SmartCare_Realm` ; les clés de signature sont lues à l'adresse interne `http://keycloak:9090/realms/SmartCare_Realm/protocol/openid-connect/certs`.

Les ports hôte sont liés à la boucle locale. La configuration est réservée aux ateliers de développement, **pas à un déploiement en production**. La base MongoDB est une base de démonstration sans authentification dans ce réseau isolé ; les volumes persistent après `docker compose down`. Ne pas utiliser `down -v` si vous souhaitez conserver ces données.

Vérifications à réaliser après démarrage (attendre l'enregistrement dans Eureka) :

- http://localhost:8761 : Eureka, Gateway et Pharmacy en statut UP.
- http://localhost:8888/actuator/health : santé du Config Server.
- http://localhost:8888/pharmacy-service/default : configuration native servie.
- http://localhost:8000/api/medications : 401 sans jeton, 200 avec un jeton autorisé.
- http://localhost:4200/pharmacy : interface Angular.
- Pour préparer RabbitMQ : `docker compose --profile messaging up -d rabbitmq`.

Les ports et le lancement IntelliJ déjà utilisés restent possibles ; aucune modification du `pom.xml` ni du fichier `application.properties` de Pharmacy n'a été faite.

## 3. Comparaison avec Appointment

| Élément | Appointment (référence) | Pharmacy (après alignement structurel) |
|---|---|---|
| Java 17, Spring Boot / Spring Cloud | 3.5.6 / 2025.0.0 | 3.5.16 / 2025.0.3 (versions conservées) |
| Maven Wrapper, Dockerfiles et Compose | Présents | Ajoutés ou conservés |
| MongoDB et Spring Data | Rendez-vous et médecins | Médicaments, catégories, stocks et mouvements |
| Eureka, Gateway et Actuator | Présents | Présents |
| OAuth2 Resource Server / Keycloak | Rôles admin/user/doctor | Rôles pharmacien/responsable_pharmacie, audience vérifiée |
| OpenFeign | Appel à patient-service, transfert Bearer | Absent |
| Gestion des erreurs Feign | RestControllerAdvice, 404/502/503 | Exceptions métier locales ; pas de client distant |
| RabbitMQ | Producteur vers appointmentQueue | Broker optionnel uniquement ; aucun code AMQP |
| Config Server | Dépôt Git distant smartcare-config | Module ajouté, profil native par défaut (Git configurable) |
| Config Client | spring-cloud-starter-config, spring.config.import | Non raccordé |
| Spring Cloud Bus / RefreshScope | Présents | Absents |
| Tests automatisés | Test de démarrage Spring | 7 tests de sécurité MVC ciblés (présents dans le code, non relancés ici) |
| Docker Hub / déploiement distant | Documentés dans la branche Appointment | Images locales définies, pas de publication ni de test distant attesté |

Le dépôt de configuration de la branche Appointment ne contient actuellement aucun fichier `pharmacy-service.properties`. Le Config Server de cette branche démarre donc en mode native à partir d'une configuration de Pharmacy fournie dans le classpath, sans dépendance au dépôt personnel d'un coéquipier. Pour utiliser ultérieurement un dépôt de configuration Git autorisé : activer le profil `git` avec `CONFIG_SERVER_PROFILE=git` et renseigner `CONFIG_GIT_URI` et éventuellement `CONFIG_GIT_LABEL`. Ne pas y stocker de secrets. Le client reste à ajouter lors du prochain atelier.

## 4. Travaux suivants

1. Tester le lancement Docker et les routes sécurisées, puis les mouvements de stock avec MongoDB en replica set.
2. Raccorder Pharmacy au Config Server, avec configuration locale de secours et exposition minimale des endpoints Actuator.
3. Intégrer OpenFeign vers ePrescription pour la vérification de prescription, après stabilisation du contrat d'API.
4. Ajouter des événements RabbitMQ pertinents (ex. stock faible / délivrance) et les consommateurs associés.
5. Ajouter Spring Cloud Bus et la mise à jour de propriétés non sensibles sans redémarrage.

Le présent alignement ne constitue pas une validation d'exécution des conteneurs : les builds Maven et les tests de bout en bout doivent encore être exécutés.
