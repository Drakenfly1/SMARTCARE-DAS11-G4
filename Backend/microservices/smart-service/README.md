# Smart Service

Microservice 5 du projet SmartCare, responsable des statistiques hospitalières, de l'analyse des données et des prédictions intelligentes.

## Objectif

Développer un microservice indépendant utilisant Python et FastAPI pour analyser les informations hospitalières et produire des indicateurs facilitant la prise de décision.

## Technologies proposées

- Langage : Python
- Framework : FastAPI
- Analyse de données : Pandas
- Machine Learning : Scikit-learn
- Communication : API REST

## Fonctionnalités

- Récupérer les données nécessaires depuis les autres microservices
- Calculer le nombre total de patients
- Calculer le nombre total de rendez-vous
- Produire des statistiques sur les consultations
- Analyser les médicaments les plus utilisés
- Produire des statistiques sur les prescriptions médicales
- Générer des indicateurs pour le tableau de bord
- Analyser l'évolution des rendez-vous
- Réaliser des prédictions simples sur les rendez-vous futurs
- Créer les API REST avec FastAPI
- Tester et documenter les endpoints

## Branche GitHub

`microserv5-smartService`

## Communication avec les autres microservices

- Patient Service : récupérer les données statistiques des patients
- Appointment Service : analyser les rendez-vous et les consultations
- E-Prescription Service : analyser les prescriptions
- Pharmacy Service : récupérer les indicateurs sur les médicaments et les stocks

## Sécurité

- Utiliser des données anonymisées ou agrégées pour les analyses
- Protéger les accès aux API
- Ne pas exposer les informations médicales personnelles

## Livrables

- Code source Python fonctionnel
- API REST documentée
- Statistiques hospitalières
- Prédictions simples
- Tests des endpoints

---

# Atelier 3 : API Gateway (configuration dynamique) et Circuit Breaker

## Architecture

| Service | Technologie | Port | Nom dans Eureka |
|---|---|---|---|
| Eureka Server (`Backend/eureka-server`) | Spring Boot 3.5.6 | 8761 | aucun |
| API Gateway (`Backend/gateway`) | Spring Cloud Gateway Server MVC | 8080 | SMARTCARE-API-GATEWAY |
| Smart Service | Python + FastAPI | 8090 et 8091 | SMART-SERVICE |

Le service est écrit en Python. Il s'enregistre auprès d'Eureka avec la bibliothèque
`py-eureka-client` (nom d'application `smart-service`). La Gateway le trouve ensuite par son
nom de service (`lb://SMART-SERVICE`), sans connaître son adresse ni son port.

## Endpoints exposés

| Méthode | URL (via la Gateway) | Description |
|---|---|---|
| GET | `/api/smart/stats` | Statistiques agrégées et anonymisées |
| GET | `/api/smart/instance` | Port de l'instance qui répond (test du load balancing) |

Tous les endpoints sont sous `/api/smart/`, car la Gateway ne retire pas le préfixe.
Le service expose aussi `/health` (utilisé par Eureka) et la documentation Swagger sur `/docs`.

## Lancement

```bash
python -m pip install -r requirements.txt
export PORT=8090
python -m uvicorn main:app --port 8090
```

Ordre de démarrage : Eureka Server, puis Smart Service, puis API Gateway.

## 1. Routage dynamique

Route de la Gateway (`application-dynamic.properties`) :

```properties
spring.cloud.gateway.server.webmvc.routes[4].id=smart-service
spring.cloud.gateway.server.webmvc.routes[4].uri=lb://SMART-SERVICE
spring.cloud.gateway.server.webmvc.routes[4].predicates[0]=Path=/api/smart/**,/api/smart
```

Le service et la Gateway sont enregistrés dans Eureka :

![Dashboard Eureka : Gateway et Smart Service](screenshots/01-eureka-dashboard.png)

Même réponse en appelant directement le service (port 8090) et via la Gateway (port 8080) :

![Appel direct sur 8090](screenshots/02-smart-direct-8090.png)

![Appel via la Gateway sur 8080](screenshots/03-smart-via-gateway-8080.png)

## 2. Load balancing

Deux instances du service (ports 8090 et 8091, lancées avec la variable `PORT`) sont
enregistrées sous le même nom `SMART-SERVICE` :

![Eureka : 2 instances](screenshots/04-eureka-two-instances.png)

En appelant `GET http://localhost:8080/api/smart/instance` plusieurs fois via la Gateway,
les ports alternent entre les deux instances. C'est la stratégie par défaut de
Spring Cloud LoadBalancer, **Round Robin** :

![Répartition Round Robin](screenshots/05-load-balancing-roundrobin.png)

## 3. Circuit Breaker (Resilience4j)

### Configuration

Filtre `CircuitBreaker` sur la route du service (`application-dynamic.properties`) :

```properties
spring.cloud.gateway.server.webmvc.routes[4].filters[0].name=CircuitBreaker
spring.cloud.gateway.server.webmvc.routes[4].filters[0].args.id=smartCB
spring.cloud.gateway.server.webmvc.routes[4].filters[0].args.fallbackUri=forward:/fallback/smart
spring.cloud.gateway.server.webmvc.routes[4].filters[0].args.statusCodes=500,502,503,504
```

Paramètres Resilience4j (`application.properties` de la Gateway) :

```properties
resilience4j.circuitbreaker.instances.smartCB.sliding-window-size=5
resilience4j.circuitbreaker.instances.smartCB.minimum-number-of-calls=3
resilience4j.circuitbreaker.instances.smartCB.failure-rate-threshold=50
resilience4j.circuitbreaker.instances.smartCB.wait-duration-in-open-state=30s
resilience4j.circuitbreaker.instances.smartCB.permitted-number-of-calls-in-half-open-state=2
resilience4j.circuitbreaker.instances.smartCB.automatic-transition-from-open-to-half-open-enabled=true
resilience4j.circuitbreaker.instances.smartCB.register-health-indicator=true
```

| Paramètre | Valeur |
|---|---|
| sliding-window-size | 5 |
| minimum-number-of-calls | 3 |
| failure-rate-threshold | 50 % |
| wait-duration-in-open-state | 30 s |
| permitted-number-of-calls-in-half-open-state | 2 |

### Fallback

Si le service est indisponible, la Gateway répond avec le contrôleur de repli
`FallbackController` (`/fallback/smart`) :

```json
{"message": "Smart service is temporarily unavailable", "degraded": true}
```

### Test

L'état du circuit est visible dans `http://localhost:8080/actuator/health`.

**État normal (CLOSED)** : les instances sont démarrées, les requêtes passent.

![Circuit CLOSED](screenshots/07-circuitbreaker-closed.png)

**Indisponibilité** : les deux instances sont arrêtées. Les requêtes reçoivent la réponse
de repli au lieu d'une erreur :

![Réponse de fallback](screenshots/08-fallback-response.png)

**Circuit OPEN** : après plusieurs échecs (taux d'échec supérieur à 50 %), le circuit
s'ouvre et les appels suivants ne sont plus transmis au service :

![Circuit OPEN](screenshots/09-circuitbreaker-open.png)

**Récupération** : une instance est redémarrée. Après le délai d'attente (30 s), le circuit
passe en HALF_OPEN puis revient à CLOSED après 2 appels réussis :

![Circuit CLOSED après récupération](screenshots/10-circuitbreaker-recovered.png)