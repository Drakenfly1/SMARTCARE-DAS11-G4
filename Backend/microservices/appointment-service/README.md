# Appointment Service
 
Microservice 2 du projet SmartCare, responsable de la gestion des rendez-vous médicaux
 
**Équipe : TuniTech (DAS11-G4)**
- Lyna Moujahed
- Mouhamed Ayoub Hajri
- Ayoub Maatoug
- Tenkwa Njanda P
 
# Objectif
Développer le microservice de gestion des rendez-vous médicaux pour Smart Hospital.
 
# Fonctionnalités
- [ ] Ajouter un rendez-vous
- [ ] Afficher la liste des rendez-vous
- [ ] Rechercher un rendez-vous
- [ ] Modifier un rendez-vous
- [ ] Annuler un rendez-vous
- [ ] Vérifier la disponibilité des médecins
- [ ] Associer un rendez-vous à un patient et à un médecin
- [ ] Gérer les statuts des rendez-vous
- [ ] Créer les API REST
- [ ] Configurer la base de données
- [ ] Tester les endpoints
 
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
connaître leur adresse ni leur port.
 
## Endpoints exposés par le service
 
| Méthode | URL (via la Gateway) | Description |
|---|---|---|
| GET | `/api/appointments` | Liste des rendez-vous |
| GET | `/api/appointments/{id}` | Détail d'un rendez-vous |
| POST | `/api/appointments` | Création d'un rendez-vous |
| DELETE | `/api/appointments/{id}` | Suppression d'un rendez-vous (rôle `admin`) |
| GET | `/api/appointments/instance` | Port de l'instance qui répond (test du load balancing) |
 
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
| Rôles du client | `admin`, `user` |
| Utilisateurs | `ahmed` (rôle `admin`), `amine` (rôle `user`) |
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
 
Deux rôles de client (`admin`, `user`) et deux utilisateurs :
 
| Utilisateur | Rôle |
|---|---|
| ahmed | admin |
| amine | user |
 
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
 
### Realm de confiance (`application.properties`)
 
```properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8089/realms/SmartCare_Realm
```
 
### `SecurityConfig`
 
Le service vérifie la signature, l'émetteur et l'expiration du jeton. Un convertisseur transforme les rôles de `resource_access` en autorités Spring (`ROLE_admin`, `ROLE_user`), car Spring ne lit pas ce claim par défaut :
 
```java
@Configuration
@EnableMethodSecurity
public class SecurityConfig {
 
    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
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
 
### Règles par rôle (contrôleur)
 
| Méthode | Règle |
|---|---|
| GET (lecture) | `@PreAuthorize("hasAnyRole('admin','user')")` |
| DELETE (suppression) | `@PreAuthorize("hasRole('admin')")` |
 
## 5. Tests
 
| Test | Résultat attendu | Résultat |
|---|---|---|
| `GET /api/appointments` sans jeton | 401 | OK |
| `GET /api/appointments` avec jeton | 200 | OK |
| `GET` avec le jeton d'Amine (`user`) | 200 | OK |
| `DELETE` avec le jeton d'Amine (`user`) | 403 | OK |
| `DELETE` avec le jeton d'Ahmed (`admin`) | 204 | OK |
 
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
 
---
 
## Ordre de démarrage
 
1. MongoDB
2. Keycloak (8089)
3. Eureka Server (8761)
4. Appointment Service (8085, puis une deuxième instance)
5. API Gateway (8080)
 