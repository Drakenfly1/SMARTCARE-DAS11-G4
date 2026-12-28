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

Les rôles métier suivent le [diagramme de cas d'utilisation UML de Pharmacy](../../../Documentation/Diagrams/pharmacy-service/pharmacy-use-diagram.drawio.png) : Pharmacien et Responsable pharmacie. Le Responsable hérite des opérations du Pharmacien.

Le microservice est un OAuth2 Resource Server. L'issuer par défaut est
`http://localhost:9090/realms/SmartCare_Realm` (variable `KEYCLOAK_ISSUER_URI`),
l'audience exigée est `pharmacy-service`. Les rôles sont extraits uniquement de `resource_access.pharmacy-service.roles`. Les anciennes valeurs génériques `admin` et `user` ne donnent plus accès. Les annotations `@PreAuthorize` complètent les règles HTTP, et les nouvelles routes sont interdites par défaut jusqu'à leur autorisation explicite.

| Cas d'utilisation / API | pharmacien | responsable_pharmacie |
|---|---|---|
| Consulter les médicaments, stocks et historique des mouvements | Oui | Oui |
| Enregistrer une entrée ou sortie de stock existant (POST /api/stocks/{id}/entry, /exit) | Oui | Oui |
| Ajouter, modifier, supprimer un médicament | Non | Oui |
| Gérer les catégories (y compris leur consultation) | Non | Oui |
| Consulter les alertes de stock (GET /api/stocks/alerts) | Non | Oui |
| Créer une fiche de stock (POST /api/stocks) | Non | Oui |
| Créer, consulter, confirmer une délivrance | Prévu par UML, API absente | Prévu par UML, API absente |

Les délivrances et vérifications de prescriptions sont dans le diagramme mais pas implémentées dans les contrôleurs de cette branche ; elles ne sont pas exposées par cette modification. Par moindre privilège, la création d'une fiche de stock et l'ensemble des opérations sur les catégories sont réservés au responsable.

- Sans JWT valide : HTTP 401. Rôle insuffisant : HTTP 403.
- GET /actuator/health et /actuator/info restent publics.
- Le rôle technique optionnel `gateway_read` n'est pas un rôle métier. Il sert uniquement au test Client Credentials du Gateway (`azp=gateway`) : GET/HEAD de `/api/medications` et `/api/medications/instance`. Aucun droit de modification du stock ni du catalogue.

Port : 8074 par défaut (variable `PHARMACY_PORT`). Démarrage : `mvn spring-boot:run`, tests : `mvn test`.

### Configuration Keycloak

1. Ouvrir `http://localhost:9090/admin/`. Utiliser le realm `SmartCare_Realm` (le créer seulement s'il n'existe pas).
2. Utiliser ou créer le client OpenID Connect `pharmacy-service` : Client authentication On, Direct access grants On pour le TP local, Standard flow Off et Service account roles Off.
3. Dans les rôles **du client**, créer `pharmacien` et `responsable_pharmacie` (exactement ces noms, minuscules sans accents). Le second peut être un rôle composite incluant `pharmacien` pour représenter la généralisation du diagramme ; le code autorise déjà le responsable à effectuer les opérations du pharmacien même si seul son rôle est présent dans le JWT.
4. Assigner `responsable_pharmacie` à ahmed et `pharmacien` à amine via Users > Role mapping > Assign role > Filter by clients. Définir leurs mots de passe non temporaires. Ne pas leur attribuer `gateway_read`.
5. Dans Client scopes, vérifier que le scope `roles` est un scope par défaut. Dans `pharmacy-service-dedicated` > Scope, si Full scope allowed est désactivé, autoriser les deux rôles métier. Dans Mappers > Add mapper > By configuration > Audience, ajouter un mapper nommé `pharmacy-audience` avec Included Client Audience = `pharmacy-service`, Add to access token = On et Add to ID token = Off.
6. Récupérer le secret du client dans Credentials ; ne pas l'ajouter à GitHub.
7. Pour le premier atelier Gateway au moyen de Client Credentials, créer aussi le rôle technique `gateway_read` dans les rôles de `pharmacy-service`. L'assigner uniquement au compte de service du client `gateway` avec audience Pharmacy et scope correspondant, voir [Gateway README](../../gateway/README.md). Ce rôle ne doit pas être assigné aux utilisateurs.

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
| GET /api/medications | Ahmed / responsable_pharmacie | 200 |
| POST /api/medications | Ahmed / responsable_pharmacie | 201 |
| GET /api/medications | Amine / pharmacien | 200 |
| POST, PUT, DELETE /api/medications | Amine / pharmacien | 403 |
| POST /api/stocks/{id}/entry ou /exit | Amine / pharmacien | 200 (stock existant, requête valide) |
| GET /api/stocks/alerts | Amine / pharmacien | 403 |
| GET /api/stocks/alerts | Ahmed / responsable_pharmacie | 200 |

GET `/api/medications/instance` permet aussi de vérifier l'instance Pharmacy (port) avec un JWT valide et le rôle pharmacien, responsable_pharmacie ou le rôle technique gateway_read.
Les tests Maven utilisent un JwtDecoder simulé : vérifier en complément les vrais JWT dans Postman. Les mots de passe, secrets et tokens restent hors Git. Les Direct Access Grants et HTTP sont réservés à ce TP local ; en production, préférer HTTPS et Authorization Code + PKCE.

