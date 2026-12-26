# SmartCare Backend — Pharmacy Service

Architecture alignée sur la branche `microserv2-appointmentService` : Docker Compose, Eureka, Gateway, Keycloak, Spring Cloud Config, RabbitMQ, OpenFeign, Spring Cloud Bus. Les sources des autres microservices, les routes du Gateway et les rôles de Pharmacy sont conservés.

```text
Backend/
├── docker-compose.yml
├── .env.example
├── config-server/
│   └── config/               # configuration externe de Pharmacy
├── eureka-server/
├── gateway/
├── keycloak/
│   ├── import/               # exports privés ignorés par Git
│   ├── templates/SmartCare_Realm.json
│   └── themes/smartcare/
└── microservices/
    ├── appointment-service/
    ├── e-prescription-service/
    ├── patient-service/
    ├── pharmacy-service/     # client Config, Feign, AMQP, Bus
    └── smart-service/
```

## 1. Corriger le lancement Maven sous Windows

Le script Eureka `mvnw.cmd` a été réparé : la première ligne doit commencer par `<#`, pas `< #`. Les wrappers des quatre modules ciblent Maven **3.9.16**, version stable. Depuis Backend :

```powershell
git pull --ff-only origin microserv4-pharmacyService
Push-Location eureka-server
.\mvnw.cmd -v
Pop-Location
```

Si tu as déjà Maven installé, `mvn -v` est également valable. Java 17 recommandé. Ensuite construire les jars :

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

Lancer les tests séparément dans Pharmacy : `.\mvnw.cmd test`. L'option -DskipTests ne valide pas les tests.

## 2. Préparer Keycloak et RabbitMQ

Docker Desktop et le moteur Docker doivent être démarrés. Arrêter les processus locaux qui utilisent les mêmes ports que Compose avant de lancer toute la stack. Les volumes Docker ne sont pas la base MongoDB locale.

Depuis Backend, créer .env si absent et remplacer les deux mots de passe d'exemple :

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
if (!(Test-Path .\keycloak\import\SmartCare_Realm.json)) {
    Copy-Item .\keycloak\templates\SmartCare_Realm.json .\keycloak\import\SmartCare_Realm.json
}
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Le template Keycloak est un realm de **démonstration neuf**, sans mot de passe et sans secret de client, inspiré d'Appointment. Si ton realm existe déjà, ne le supprime pas ; complète les rôles et mappers manquants. Voir [import Keycloak](keycloak/import/README.md). Dans Keycloak, définir des mots de passe non temporaires pour Ahmed, Amine et Sara, et récupérer le secret du client Pharmacy dans Credentials. En plus des rôles client existants, Ahmed et Amine doivent avoir le realm role **PHARMACIEN** pour appeler l'ePrescription sécurisé. 

| Composant | Hôte | Conteneur |
|---|---:|---:|
| Eureka | 8761 | 8761 |
| API Gateway | 8000 | 8080 |
| Pharmacy Service | 8001 | 8074 |
| Config Server | 8888 | 8888 |
| Keycloak | 9090 | 9090 |
| MongoDB | 27018 | 27017 |
| RabbitMQ AMQP | 5673 | 5672 |
| RabbitMQ Management | 15673 | 15672 |
| Frontend Angular | 4200 | 80 |

La stack locale est exposée seulement sur localhost. MongoDB est en replica set mono-nœud pour permettre les transactions (base de démonstration, sans authentification). Ne jamais utiliser cette configuration telle quelle en production. Les volumes persistent : ne pas exécuter `docker compose down -v` si les données doivent être conservées.

## 3. Config Server et Config Client

La configuration de Pharmacy est externalisée dans `config-server/config/pharmacy-service.properties` et `pharmacy-service-docker.properties`. La stack Compose monte ce dossier en lecture seule côté serveur : il est modifiable sur l'hôte. Client : `spring-cloud-starter-config`, `spring.config.import` et `spring.application.name=pharmacy-service`.

- Mode native (par défaut) : Config Server lit les fichiers locaux. Vérifier http://localhost:8888/pharmacy-service/default ou http://localhost:8888/pharmacy-service/docker.
- Mode Git (comme Appointment) : définir `CONFIG_SERVER_PROFILE=git` dans .env, puis recréer Config Server. Par défaut, il lit le dépôt SmartCare, branche microserv4-pharmacyService, sous Backend/config-server/config. Pour un autre dépôt autorisé, définir CONFIG_GIT_URI et CONFIG_GIT_LABEL. Il faut pousser les changements de configuration Git pour qu'ils soient servis.
- En IntelliJ, le Config Client est optionnel et garde ses valeurs locales si le serveur est indisponible. Compose exige le Config Server en bonne santé avant de démarrer Pharmacy.
- Ne jamais mettre de secrets réels dans le dépôt. Les identifiants RabbitMQ et les adresses de l'infrastructure sont fournis par variables d'environnement.

### Refresh / Spring Cloud Bus

1. Connecté en tant que responsable, Postman : GET `http://localhost:8000/api/stocks/settings` avec le JWT. Le champ notificationPrefix vaut SmartCare Pharmacy.
2. En mode native, modifier uniquement `smartcare.notification.prefix` dans `config-server/config/pharmacy-service.properties`. En mode Git, modifier puis pousser le fichier dans le dépôt de configuration.
3. Vérifier la nouvelle valeur sur le Config Server : `GET http://localhost:8888/pharmacy-service/docker`.
4. Pour une seule instance, POST `http://localhost:8001/actuator/refresh` avec JWT responsable. Pour la diffusion par RabbitMQ/Bus : POST `http://localhost:8001/actuator/busrefresh` avec JWT responsable et broker opérationnel. Ne pas passer par le Gateway pour ces endpoints Actuator.
5. Relancer GET /api/stocks/settings. Le bean NotificationSettings utilise @RefreshScope. Aucun redémarrage ne devrait être nécessaire pour ce préfixe ; les tests de runtime restent à réaliser.

Les endpoints sensibles de type env ne sont pas exposés et les endpoints refresh et busrefresh sont réservés au responsable.

## 4. RabbitMQ

RabbitMQ est maintenant démarré avec Compose. Aller sur http://localhost:15673 avec les identifiants définis dans .env.

- Exchange topic durable : `smartcare.events` (même exchange que ePrescription).
- Queue durable : `pharmacy.stock.events`, binding `pharmacy.stock.#`.
- `pharmacy.stock.created` après création de stock.
- `pharmacy.stock.movement` après entrée/sortie, ou `pharmacy.stock.low` après sortie lorsque le seuil est atteint.
- Le contenu JSON inclut l'événement et le préfixe de notification, sans données de patient.
- Pour vérifier sans faire une entrée/sortie, créer un médicament de test puis initialiser son stock. Vérifier que la queue contient un message et consulter son contenu (Get messages, requeue pour ne pas le supprimer).

Les mouvements sont publiés après commit MongoDB, mais l'envoi AMQP est best effort : une panne du broker est journalisée et ne provoque pas un faux échec métier. Un outbox persistant et des confirmations/reprises restent nécessaires pour une livraison garantie. Pas de faux événement `pharmacy.prescription.dispensed` : ce flux est réservé à la future délivrance métier réelle.

En mode IntelliJ, RabbitMQ est désactivé par défaut pour ne pas bloquer l'usage local existant. Démarrer RabbitMQ (ex. `docker compose up -d rabbitmq`) et définir dans la Run Configuration Pharmacy :
`RABBITMQ_ENABLED=true; RABBITMQ_HOST=localhost; RABBITMQ_PORT=5673; RABBITMQ_USER=smartcare; RABBITMQ_PASSWORD=<mot de passe local>`. Si un RabbitMQ local utilise déjà 5672, adapter le port.

## 5. OpenFeign vers ePrescription

Le contrat de la branche microserv3-ePrescriptionService est réellement `GET /api/prescriptions/{id}` (UUID). Le client `PrescriptionClient` utilise le nom Eureka `e-prescription-service` avec timeout et transfert Bearer limité à ce client.

Endpoint Pharmacy (responsable ou pharmacien uniquement) :

```http
GET http://localhost:8000/api/dispensations/prescriptions/{uuid}/verification
Authorization: Bearer <JWT>
```

La réponse contient uniquement prescriptionId, reference, status, validUntil et issuedAndNotExpired. Le booléen vérifie uniquement le statut ISSUED et la date, pas la légitimité d'une délivrance, le stock ou la posologie. La vérification ne modifie aucune ordonnance. 404 si absente, 403 si ePrescription refuse le jeton, 503 si le service est indisponible ; un fallback Gateway peut présenter l'erreur de service.

**Tester avec les deux services dans le même environnement réseau.** Les sources ePrescription n'ont pas été copiées sur Pharmacy. Lancer ePrescription depuis sa branche dans un dossier/worktree distinct, avec son profil sécurisé et sa base (profil h2 possible pour le test) ; remplacer son issuer par `http://localhost:9090/realms/SmartCare_Realm`. Vérifier qu'il est enregistré sur le même Eureka. Les tokens Pharmacy doivent porter le realm role PHARMACIEN, car ePrescription contrôle les rôles de realm. Ne pas désactiver la sécurité pour faire réussir le test. Pour un test isolé sans Eureka, définir EPRESCRIPTION_URL vers une instance autorisée et joignable.

## 6. Limites et validation

Les fichiers et le code sont préparés. Il reste à exécuter les tests Maven, le Docker Compose réel, l'import Keycloak et les scénarios Postman sur la machine locale. Aucun autre microservice ou autre branche n'a été modifié. Les images Docker Hub ne sont pas publiées. La délivrance métier et l'outbox sont des développements futurs.
