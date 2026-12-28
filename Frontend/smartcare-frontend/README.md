# SmartcareFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.31.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

---

## SmartCare — module Pharmacy (MS4)

Ce dossier reprend le frontend Angular de `microserv2-appointmentService` (commit
`add8aab30891b59d476716b1f1d575ff10417b49`). Les écrans Appointment sont conservés.
Le module Pharmacy est chargé à la route `/pharmacy`.

### Démarrage local (Windows)

Démarrer MongoDB (Replica Set pour les transactions de stock), Keycloak (9090),
Eureka (8761), Pharmacy Service (8001), puis Gateway (8000, profil dynamic).

```powershell
cd Frontend/smartcare-frontend
npm ci
npm start
```

Ouvrir `http://localhost:4200`. Node.js 22.12+ ou 24 est recommandé pour ce
projet Angular 21. Le proxy Angular (`src/proxy.conf.json`) transmet les routes
`/api/**` au Gateway 8000. Modifier son target si le Gateway écoute sur un autre
port, puis redémarrer Angular. Le navigateur utilise la même origine pour les API :
aucun changement CORS dans le backend n'est nécessaire pour ce mode.

Le fichier `public/runtime-config.js` définit l'URL publique de Keycloak (9090
par défaut). Modifier uniquement cette URL si votre serveur utilise un autre port.
Les routes et identifiants des clients métier restent distincts.

### Keycloak (realm SmartCare_Realm)

Créer ou réutiliser le client OpenID Connect **smartcare-frontend** :
- Client authentication : OFF (client public, aucun secret dans Angular).
- Standard flow : ON ; PKCE S256 ; Direct access grants et Implicit flow : OFF.
- Valid redirect URIs pour le développement local : `http://localhost:4200/*`.
- Valid post logout redirect URIs : `http://localhost:4200/`.
- Web origins : `http://localhost:4200` (pas de wildcard global).
- Client scopes : conserver `roles` en scope par défaut. Si Full Scope Allowed
  est désactivé, associer les rôles du client `pharmacy-service`
  (`pharmacien`, `responsable_pharmacie`) au scope du frontend afin que les
  rôles effectivement détenus par l'utilisateur apparaissent dans le jeton.
  Conserver aussi les scopes Appointment existants.
- Dans Client scopes > smartcare-frontend-dedicated > Mappers, ajouter un
  mapper Audience vers `pharmacy-service` si l'audience n'est pas déjà
  présente : Add to access token ON, Add to ID token OFF.
  Le mapper du client pharmacy-service seul ne suffit pas pour les jetons
  émis pour smartcare-frontend.
- Réutiliser les utilisateurs existants : ahmed (responsable_pharmacie) et
  amine (pharmacien). Ne pas modifier leurs mots de passe dans le code.
- Après modification de la configuration, se déconnecter et se reconnecter.
  Vérifier localement que le JWT a l'émetteur attendu, `aud` contient
  `pharmacy-service` et `resource_access.pharmacy-service.roles` contient
  les rôles de l'utilisateur. Ne jamais partager le JWT ou les secrets.

### Fonctionnalités et API

| Fonctionnalité | Pharmacien | Responsable | API |
|---|---|---|---|
| Consulter/rechercher les médicaments | Oui | Oui | GET /api/medications |
| Créer/modifier/supprimer un médicament | Non | Oui | POST/PUT/DELETE /api/medications |
| Gérer les catégories | Non | Oui | /api/categories |
| Consulter les stocks | Oui | Oui | GET /api/stocks |
| Créer un stock à quantité zéro | Non | Oui | POST /api/stocks |
| Entrée/sortie du stock | Oui | Oui | POST /api/stocks/{id}/entry ou /exit |
| Historique des mouvements | Oui | Oui | GET /api/stock-movements |
| Alertes de stock bas | Non | Oui | GET /api/stocks/alerts |

Les droits sont vérifiés dans le guard et l'interface pour l'expérience
utilisateur, puis **obligatoirement** dans le backend. Le token est conservé
en mémoire par keycloak-js et envoyé via l'intercepteur aux seules routes API.
Le nom d'opérateur envoyé pour un mouvement vient du compte connecté ; le
backend actuel devrait également le dériver du JWT pour un audit non falsifiable.
Les délivrances ne sont pas implémentées dans le backend actuel, donc aucun
bouton fictif n'est affiché.

### Tests

```powershell
npm run build
npm test -- --watch=false --include "src/app/features/pharmacy/**/*.spec.ts" --include "src/app/auth/auth.guard.spec.ts"
```

Validation locale réelle : se connecter avec Ahmed, créer un médicament
et un stock ; avec Amine, consulter les médicaments et effectuer un mouvement
de stock. Vérifier l'historique puis constater que le catalogue et les alertes
ne sont pas modifiables/accessibles par Amine. Les tests unitaires simulent
les réponses API ; ils ne remplacent pas une validation avec Keycloak et MongoDB.

### Docker

Le Dockerfile et Nginx conservent le réseau Compose d'Appointment : le proxy
Nginx pointe vers `gateway:8080` et l'URL Keycloak publique est 8089 par défaut
(build arg `KEYCLOAK_URL`). Cette configuration nécessite un service nommé
gateway sur le même réseau. Le Compose de la branche Appointment n'est pas
fusionné sur la branche Pharmacy ; le démarrage local ci-dessus est la procédure MS4.
