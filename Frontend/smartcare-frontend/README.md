# SmartCare Frontend V3

Interface Angular 21 en français pour le projet SMARTCARE-DAS11-G4.
Le tableau de bord, les pages métier et la supervision s'appuient sur les API existantes du Gateway.
Design original inspiré des tableaux de bord hospitaliers modernes : vert profond, sauge, surfaces
claires, navigation latérale adaptative, cartes, tableaux, états d'attente et erreurs explicites.

Consulter le fichier **INSTALLATION.md** à la racine de l'archive pour la procédure complète,
les contrats API et les rôles.

## Démarrage local

```bash
npm ci
npm run build
npm test -- --watch=false
npm start
```

Angular : http://localhost:4200 ; Gateway : http://localhost:8000 ;
Keycloak : http://localhost:9090, realm SmartCare_Realm, client smartcare-frontend.
Ne pas démarrer Angular sur le même port qu'un frontend Docker actif.

## Organisation

- `src/app/auth` : intégration Keycloak, récupération/renouvellement du token, gardes.
- `src/app/shared` : API typée, gestion d'erreurs et journal HTTP anonymisé en mémoire.
- `src/app/features` : dashboard, patients, médecins, agenda et réservation,
  ordonnances, délivrances, pharmacie, analyses et supervision.
- `src/styles.css` : système visuel commun, composants responsifs.
- `src/proxy.conf.json`, `nginx.conf`, `dockerfile` : routage vers Gateway selon le mode de démarrage.

Le frontend ne remplace jamais les contrôles de sécurité et les transactions backend.
Les écrans liés à une API non démarrée affichent un état indisponible.
Aucune donnée clinique fictive, aucun identifiant de connexion ni token n'est embarqué.
