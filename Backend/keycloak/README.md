# SmartCare — ateliers Keycloak (Gateway et Pharmacy)

Les deux ateliers AWD sont adaptés au projet SmartCare, qui utilise **Spring Boot 3.5 / Gateway Server Web MVC** et MongoDB. Aucune migration vers WebFlux, JPA ou H2 n'est nécessaire.

```mermaid
flowchart LR
    P[Postman / client] -->|demande de jeton| K[Keycloak]
    K -->|JWT signé| P
    P -->|Bearer JWT| G[API Gateway :8080]
    G -->|Bearer JWT inchangé| M[Pharmacy :8074]
    G -. découverte .-> E[Eureka :8761]
    M -. enregistrement .-> E
    M --> D[(MongoDB :27017)]
```

- **Atelier 1 :** la Gateway vérifie la signature, l'émetteur (issuer) et la validité temporelle du JWT avant le routage. Les cinq routes, le load balancing et les fallbacks existants sont conservés. Sans token : 401.
- **Atelier 2 :** Pharmacy vérifie aussi le JWT, exige l'audience `pharmacy-service` et extrait uniquement les rôles de `resource_access.pharmacy-service.roles`. Le rôle `user` autorise les lectures ; `admin` autorise lecture et écriture. Les annotations `@PreAuthorize` sur les contrôleurs complètent les règles HTTP. Un token valide sans rôle suffisant donne 403. Cette règle protège les appels directs ET les appels via Gateway.
- Les GET `/actuator/health` et `/actuator/info` restent publics pour la démonstration ; les détails de santé ne sont pas publics. Les autres endpoints Actuator de Pharmacy exigent le rôle admin.

## 1. Keycloak (local)

Le realm existant sur la branche historique `gateway-keyclock` est `SmartCare_Realm`. Le port par défaut de cette intégration est **9090**, correspondant à l'installation locale du TP. Si Keycloak tourne sur 8089 ou un autre port, adapter l'issuer dans tous les terminaux.

Ouvrir : http://localhost:9090/admin/

### Si le realm n'existe pas

1. Dans **Manage realms > Create realm**, importer `SmartCare_Realm.json`.
2. Vérifier les deux clients, les rôles et les deux utilisateurs décrits ci-dessous.
3. **Users > ahmed > Credentials > Set password** ; choisir un mot de passe de laboratoire unique, désactiver Temporary. Faire de même pour amine.
4. **Clients > gateway > Service account roles > Assign role > Filter by clients** : attribuer uniquement `pharmacy-service / user` au compte de service gateway (il doit pouvoir lire Pharmacy pour le test du premier atelier).
5. Récupérer séparément les secrets générés dans **Credentials** de chaque client. Ne jamais les partager ni les committer.

L'import ne contient ni secret client ni mot de passe. Ne pas importer par-dessus un realm existant.

### Si le realm existe déjà (configuration manuelle)

| Paramètre | gateway | pharmacy-service |
|---|---|---|
| Client type | OpenID Connect | OpenID Connect |
| Client authentication | On | On |
| Authorization | Off | Off |
| Standard flow | Off | Off pour le TP Postman |
| Direct access grants | Off | On pour le TP |
| Service account roles | On | Off |
| Root URL / Home URL | Facultatifs | Facultatifs |

1. Créer les rôles **client** `admin` et `user` dans **Clients > pharmacy-service > Roles** (pas dans Realm roles).
2. Créer/ouvrir ahmed et amine, attribuer le rôle client `admin` à ahmed, le rôle `user` à amine via **Users > Role mapping > Assign role > Filter by clients**. Définir leurs mots de passe non temporaires et compléter leur profil.
3. Pour les deux clients : **Client scopes > [client]-dedicated > Scope**. Désactiver Full scope allowed et assigner les rôles client Pharmacy autorisés dans ce scope : `user` pour gateway, `admin` et `user` pour pharmacy-service. Vérifier que le client scope standard `roles` est assigné comme défaut.
4. Pour les deux clients : **Client scopes > [client]-dedicated > Mappers > Add mapper > By configuration > Audience**. Nom : `pharmacy-audience` ; Included Client Audience : `pharmacy-service` ; Add to access token : On ; Add to ID token : Off. Cette audience explicite est exigée par Pharmacy.
5. Dans **Clients > gateway > Service account roles**, assigner le rôle client `pharmacy-service / user` au compte de service (et pas admin). Récupérer le secret de chaque client dans Credentials.
6. Vérifier les paramètres OIDC dans http://localhost:9090/realms/SmartCare_Realm/.well-known/openid-configuration. L'issuer doit être exactement celui des deux applications.

## 2. Démarrage Windows / IntelliJ

Prérequis : Java 17+, Maven, MongoDB local, Keycloak démarré. Lancer chaque commande Maven dans son propre terminal PowerShell depuis la racine du dépôt.

```powershell
# Terminal 1 : Eureka
cd Backend/eureka-server
.\mvnw.cmd spring-boot:run
```

```powershell
# Terminal 2 : Pharmacy
$env:KEYCLOAK_ISSUER_URI="http://localhost:9090/realms/SmartCare_Realm"
cd Backend/microservices/pharmacy-service
mvn spring-boot:run
```

```powershell
# Terminal 3 : Gateway
$env:KEYCLOAK_ISSUER_URI="http://localhost:9090/realms/SmartCare_Realm"
$env:GATEWAY_PROFILE="dynamic"
cd Backend/gateway
.\mvnw.cmd spring-boot:run
```

Si 8080 est occupé, définir `$env:GATEWAY_PORT="8003"` dans le terminal Gateway avant de lancer puis remplacer 8080 dans les URL des tests. Pour le port Keycloak 8089, changer uniquement les deux variables d'issuer. IntelliJ : configurer les mêmes variables d'environnement dans les Run Configurations. Eureka et Gateway possèdent un Maven Wrapper. Pharmacy utilise Maven installé ou la fenêtre Maven d'IntelliJ.

Contrôler :
- http://localhost:8761 : `PHARMACY-SERVICE` et `SMARTCARE-API-GATEWAY` en UP (attendre l'enregistrement).
- http://localhost:8074/actuator/health : Pharmacy.
- http://localhost:8080/actuator/health : Gateway.
- Le port Pharmacy est configurable avec `PHARMACY_PORT` (défaut 8074). En dynamique, une deuxième instance sur 8075 peut servir au test load balancing ; `GET /api/medications/instance` indique le port de l'instance.

## 3. Tests Postman — atelier Gateway

1. GET `http://localhost:8080/api/medications`, Authorization = No Auth : **401 Unauthorized**.
2. Authorization > OAuth 2.0 > Get New Access Token :
   - Token Name : Gateway-Keycloak
   - Grant type : Client Credentials
   - Access Token URL : `http://localhost:9090/realms/SmartCare_Realm/protocol/openid-connect/token`
   - Client ID : `gateway`
   - Client Secret : secret du client gateway (Credentials)
   - Scope : vide ; Client Authentication : Send as Basic Auth header
3. Cliquer sur Get New Access Token > Proceed > Use Token > Send : **200 OK** (tableau vide ou liste). Ce jeton technique a uniquement le droit de lecture de Pharmacy.

## 4. Tests Postman — atelier Pharmacy

Dans Postman, créer deux tokens OAuth 2.0 avec le même Access Token URL, Client ID `pharmacy-service` et le secret de ce client. Grant type : **Password Credentials**, Username / Password : ahmed puis amine (mots de passe choisis à l'étape 1), Client Authentication : Send as Basic Auth header. Cliquer sur Use Token à chaque changement de compte.

URL directe : `http://localhost:8074/api/medications` ; URL Gateway : `http://localhost:8080/api/medications`.

Corps POST (Body > raw > JSON, données fictives ; utiliser une nouvelle référence pour éviter 409) :

```json
{
  "name": "Medicament de demonstration",
  "reference": "DEMO-001",
  "description": "Donnees fictives pour le TP",
  "price": 1.0
}
```

Résultats **attendus** lorsque les services et Keycloak sont configurés :

| Requête | Jeton | Direct Pharmacy | Via Gateway |
|---|---|---|---|
| GET | Aucun | 401 | 401 |
| GET | Client gateway (user) | 200 | 200 |
| GET | Ahmed/admin | 200 | 200 |
| POST | Ahmed/admin | 201 | 201 |
| GET | Amine/user | 200 | 200 |
| POST, PUT, DELETE, mouvement stock | Amine/user | 403 | 403 |
| GET | Valide, audience et sans rôle Pharmacy | 403 | 403 |
| GET | Expiré, invalide ou audience Pharmacy absente | 401 | 401 si invalide/expiré ; 401 de Pharmacy si audience absente |

Les rôles sont sensibles à la casse : `admin` et `user` dans Keycloak. Créer le jeton à nouveau après avoir modifié un rôle. Un 401 avec token peut signaler un issuer différent, un token expiré, une signature invalide ou une audience manquante. Un 403 indique normalement un rôle absent/insuffisant. Pour diagnostiquer localement, inspecter les champs `iss`, `aud`, `exp` et `resource_access.pharmacy-service.roles` sans partager le token.

Pour les captures du livrable : clients et rôles Keycloak, rôle mapping ahmed/amine, Eureka, Gateway 401 puis 200, Pharmacy 401, POST admin 201, GET user 200, POST user 403. Garder les secrets et les tokens masqués.

## 5. Tests automatisés

Depuis Gateway, exécuter `.\mvnw.cmd test` ; depuis Pharmacy, exécuter `mvn test`. GatewaySecurityTest lance un faux service HTTP local pour contrôler l'authentification, la transmission du Bearer token et la remontée des statuts. SecurityConfigTest de Pharmacy vérifie les règles d'accès et l'isolement des rôles, avec un JwtDecoder simulé, sans MongoDB ni Keycloak. Les signatures, issuer et audience doivent aussi être testés avec de vrais JWT Keycloak (Postman).

## 6. Limites de l'intégration

- Ce TP active la sécurité au Gateway pour toutes les routes et au niveau microservice uniquement pour Pharmacy. Les autres équipes doivent encore protéger leurs endpoints directs et adapter leurs clients (les appels REST internes vers Pharmacy doivent transmettre un token adéquat).
- Les URLs statiques des autres microservices sont à confirmer avec chaque équipe ; seule la route statique Pharmacy est corrigée ici. Les routes dynamiques existantes et les Circuit Breakers sont préservés.
- La Gateway est un Resource Server : elle retourne 401 et ne réalise pas le login navigateur à elle seule. Postman obtient le token auprès de Keycloak. Aucun CORS frontend ni OAuth2 login navigateur n'est ajouté.
- Password Credentials / Direct Access Grants et HTTP sont réservés au TP local. En production, employer HTTPS, Authorization Code + PKCE pour l'interface utilisateur, des clients confidentiels distincts pour les services, des audiences adaptées à chaque API, des rôles métiers de moindre privilège et des secrets hors Git.
- Ne pas utiliser de données patient réelles pour cette démonstration.
