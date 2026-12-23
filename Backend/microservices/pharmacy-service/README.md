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
tests : `mvn test`. Voir [le guide complet Keycloak](../../keycloak/README.md)
pour le realm, les deux clients et les tests Postman direct/via Gateway.
