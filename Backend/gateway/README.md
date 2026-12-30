# SmartCare - API Gateway (Spring Boot)

Projet Maven autonome dans `Backend/gateway/`, à côté de `Backend/eureka-server/` et `Backend/microservices/`. Pour IntelliJ IDEA, importer le fichier `Backend/gateway/pom.xml` comme projet Maven (Add as Maven Project), recharger les projets Maven, puis lancer `SmartcareGatewayApplication` avec Java 17 ou supérieur.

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
La Gateway valide les JWT du realm `SmartCare_Realm` (issuer local par defaut sur 9090, variable `KEYCLOAK_ISSUER_URI`) et transmet le header Authorization aux services. Pharmacy valide aussi le JWT et applique ses roles. Voir le [guide de Pharmacy](../microservices/pharmacy-service/README.md) pour la configuration du client `pharmacy-service`, des rôles `responsable_pharmacie` et `pharmacien`, et du mapper d'audience. Le Gateway est un Resource Server : il valide puis transmet le Bearer JWT, il ne fait pas le login navigateur. CORS frontend et la sécurité des autres microservices directs restent à traiter.

## Atelier Keycloak : test du Gateway avec Pharmacy

Démarrer MongoDB, Keycloak (9090), Eureka (8761) et Pharmacy (8074), puis :

```powershell
cd Backend/gateway
$env:KEYCLOAK_ISSUER_URI="http://localhost:9090/realms/SmartCare_Realm"
$env:GATEWAY_PROFILE="dynamic"
.\mvnw.cmd spring-boot:run
```

Si 8080 est occupé, définir `$env:GATEWAY_PORT="8003"` dans ce terminal avant le lancement. Vérifier dans Eureka que `SMARTCARE-API-GATEWAY` et `PHARMACY-SERVICE` sont UP.

Dans Postman, envoyer GET `http://localhost:8080/api/medications` sans token : 401 attendu.
Puis utiliser le token du client `pharmacy-service` obtenu avec Ahmed (responsable_pharmacie) ou Amine (pharmacien) : GET 200 attendu, POST médicament 201 pour le responsable et 403 pour le pharmacien. Le pharmacien peut cependant enregistrer les mouvements de stock existant, conformément au diagramme UML. Utiliser les rôles métier et l'audience Pharmacy du README correspondant.

Pour reproduire séparément l'atelier Gateway en Client Credentials, créer le client OpenID Connect `gateway` dans le même realm, avec Client authentication et Service account roles activés, et Standard flow / Direct access grants désactivés. Créer le rôle client technique `gateway_read` dans le client `pharmacy-service` et l'attribuer uniquement au compte de service de `gateway` ; si Full scope allowed est désactivé, attribuer ce rôle au scope dédié du client gateway. Les deux rôles métier ne sont pas attribués au compte technique. Vérifier le scope `roles` et ajouter un mapper Audience sur le scope dédié, Included Client Audience = `pharmacy-service`, access token On, ID token Off. Récupérer le secret via l'onglet Credentials.

Dans Postman : OAuth 2.0 → Client Credentials, token URL `http://localhost:9090/realms/SmartCare_Realm/protocol/openid-connect/token`, Client ID `gateway`, secret correspondant, authentification Basic. Cliquer Use Token. Le GET Pharmacy doit être autorisé, sans accorder de droit d'écriture au compte technique.

Le port Keycloak 9090 est configurable ; si le serveur du groupe est sur 8089, adapter `KEYCLOAK_ISSUER_URI` côté Gateway ET Pharmacy. Ne jamais committer les secrets ou tokens. Les Password Credentials et HTTP sont réservés à la démonstration locale.

## Tests Maven

```powershell
.\mvnw.cmd test
```

`GatewaySecurityTest` vérifie que le Gateway refuse les jetons absents/invalides, transmet Authorization au service et remonte le statut 403. Les tests réels avec Keycloak et Eureka doivent aussi être exécutés localement.

## Git

Ce module est intégré à la branche `microserv4-pharmacyService` sans fusionner les autres fichiers de la branche `gateway-keyclock`. Les dossiers `target/` et `.idea/` sont exclus.
