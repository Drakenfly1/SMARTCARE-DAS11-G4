# Pharmacy Service

Microservice 4 du projet SmartCare, responsable de la gestion des médicaments et du stock de la pharmacie hospitalière.

## Objectif
Développer un service indépendant permettant de gérer les médicaments disponibles, les quantités en stock et les mouvements de stock.

## Fonctionnalités
- [ ] Ajouter un médicament
- [ ] Afficher la liste des médicaments
- [ ] Rechercher un médicament
- [ ] Modifier les informations d'un médicament
- [ ] Supprimer un médicament
- [ ] Gérer les quantités en stock
- [ ] Signaler les médicaments en rupture de stock
- [ ] Gérer les dates d'expiration des médicaments
- [ ] Créer une ordonnance médicale
- [ ] Associer une ordonnance à un patient et à un médecin
- [ ] Consulter les ordonnances
- [ ] Créer les API REST
- [ ] Configurer la base de données
- [ ] Tester les endpoints

## Branche GitHub
microserv4-pharmacyService

## Communication avec les autres microservices
- E-Prescription Service : consulter les prescriptions validées afin de préparer la délivrance des médicaments
- Smart Service : fournir des statistiques sur les stocks et les médicaments

## Livrables
- Code source fonctionnel
- API REST documentée
- Base de données configurée
- Tests des endpoints

## Sécurité Keycloak (atelier AWD)

Le microservice est un OAuth2 Resource Server. L'issuer par défaut est
`http://localhost:9090/realms/SmartCare_Realm` (variable `KEYCLOAK_ISSUER_URI`),
l'audience exigée est `pharmacy-service`. Les rôles client `admin` et `user`
sont extraits de `resource_access.pharmacy-service.roles`. Les annotations
`@PreAuthorize` complètent la chaîne de filtres HTTP.

- GET/HEAD : admin et user.
- POST/PUT/PATCH/DELETE : admin uniquement (y compris entrées/sorties de stock).
- Sans JWT valide : HTTP 401. Rôle insuffisant : HTTP 403.
- GET /actuator/health et /actuator/info restent publics.

Port : 8074 par défaut (variable `PHARMACY_PORT`). Démarrage : `mvn spring-boot:run`,
tests : `mvn test`.

### Configuration Keycloak (sans modifier le Gateway)

1. Ouvrir `http://localhost:9090/admin/`. Utiliser le realm `SmartCare_Realm` (le créer seulement s'il n'existe pas).
2. Créer le client OpenID Connect `pharmacy-service` : Client authentication On, Direct access grants On pour le TP local, Standard flow Off et Service account roles Off.
3. Dans les rôles **du client**, créer `admin` et `user`. Assigner `admin` à ahmed et `user` à amine via Users > Role mapping > Assign role > Filter by clients. Définir leurs mots de passe non temporaires.
4. Dans Client scopes, vérifier que le scope `roles` est un scope par défaut. Dans `pharmacy-service-dedicated` > Scope, si Full scope allowed est désactivé, autoriser les deux rôles Pharmacy. Dans Mappers > Add mapper > By configuration > Audience, ajouter un mapper nommé `pharmacy-audience` avec Included Client Audience = `pharmacy-service`, Add to access token = On et Add to ID token = Off.
5. Récupérer le secret du client dans Credentials ; ne pas l'ajouter à GitHub.

### Lancement et tests directs dans Postman

Démarrer MongoDB, Keycloak et Eureka, puis depuis la racine du dépôt :

```powershell
cd Backend/microservices/pharmacy-service
$env:KEYCLOAK_ISSUER_URI="http://localhost:9090/realms/SmartCare_Realm"
mvn spring-boot:run
```

Si Keycloak écoute sur 8089, ajuster la variable d'environnement. En cas de port Pharmacy occupé, définir `PHARMACY_PORT` avant le démarrage.

URL d'accès direct : `http://localhost:8074/api/medications`.

Dans Postman, Authorization > OAuth 2.0 > Password Credentials :
- Access Token URL : `http://localhost:9090/realms/SmartCare_Realm/protocol/openid-connect/token`
- Client ID : `pharmacy-service`
- Client Secret : celui affiché dans Keycloak
- Username / Password : ahmed puis amine, avec les mots de passe définis localement
- Client Authentication : Send as Basic Auth header

Cliquer sur Get New Access Token puis Use Token. Pour POST, utiliser Body > raw > JSON, par exemple avec des données fictives :

```json
{"name":"Medicament de demonstration","reference":"DEMO-001","price":1.0}
```

| Requête | Token | Résultat attendu |
|---|---|---|
| GET | Aucun | 401 |
| GET | Ahmed / admin | 200 |
| POST | Ahmed / admin | 201 |
| GET | Amine / user | 200 |
| POST, PUT, DELETE | Amine / user | 403 |

GET `/api/medications/instance` permet aussi de vérifier l'instance Pharmacy (port) avec un JWT valide et le rôle admin ou user.
Les tests Maven utilisent un JwtDecoder simulé : vérifier en complément les vrais JWT dans Postman. Les mots de passe, secrets et tokens restent hors Git. Les Direct Access Grants et HTTP sont réservés à ce TP local ; en production, préférer HTTPS et Authorization Code + PKCE.

