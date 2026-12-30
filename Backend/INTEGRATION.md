# SmartCare — intégration locale

## Docker Compose

Depuis la racine du dépôt, ouvrir PowerShell :

```powershell
cd Backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Renseigner tous les secrets et mots de passe dans `.env`. Pour une installation existante, conserver les mots de passe des bases et du broker, ajouter les variables manquantes de `.env.example`, et utiliser le secret du client Keycloak `smartcare-analytics`. Ne jamais versionner `.env`. Arrêter les processus IntelliJ, Uvicorn, Angular et Keycloak locaux qui occupent les mêmes ports avant le lancement. Ne pas utiliser `docker compose down -v` pour une mise à jour : les volumes contiennent les données. Les bases locales hors Docker ne sont pas automatiquement migrées.

La configuration centralisée utilise le profil native par défaut et est disponible sur `http://localhost:8010/patient-service/docker`. Pour utiliser la configuration Git, passer `CONFIG_SERVER_PROFILE=git` dans `.env` et préciser le dépôt et la branche après publication.

## Keycloak

Console : http://localhost:9090/admin/
Realm : SmartCare_Realm. Le template propre est importé uniquement au premier démarrage. Si le volume contient déjà le realm, contrôler le client confidentiel `smartcare-analytics` (Service accounts enabled, Standard flow disabled), son secret identique à `.env`, son rôle de realm `SMART_ANALYTICS_READ` et son audience `pharmacy-service`. Les utilisateurs métier de test sont distincts du compte d’administration Keycloak. Définir leurs mots de passe dans la console (Users > Credentials). Le template ne contient aucun mot de passe utilisateur. L'inscription patient attribue les rôles PATIENT et user. Les droits métier restent appliqués côté microservices. Les exports d'un realm peuvent contenir des informations sensibles : renouveler tout secret précédemment versionné ou exposé.

## Documentation API

Ouvrir http://localhost:8000/swagger-ui/index.html. Choisir un des cinq services via le menu. Les définitions sont accessibles en GET sans jeton pour le développement local ; les routes métiers restent protégées par JWT et par les autorisations des microservices. Utiliser Authorize avec un jeton d'accès valide (pas l'ID token). Ne pas publier cette configuration de développement sur Internet ou l'utiliser avec des données de santé réelles.

```powershell
$services = @("patients", "appointments", "prescriptions", "pharmacy", "smart")
foreach ($service in $services) {
    $url = "http://localhost:8000/openapi/$service"
    $status = curl.exe -s -o NUL -w "%{http_code}" --max-time 15 $url
    Write-Host "$status : $url"
}
```

Le résultat attendu après l'enregistrement Eureka de tous les services est HTTP 200 pour les cinq définitions. Si un service ne répond pas, vérifier `docker compose logs <service>` et http://localhost:8761.

## Ports locaux

| Composant | Port |
|---|---:|
| Frontend | 4200 |
| API Gateway | 8000 |
| Config Server | 8010 |
| Eureka | 8761 |
| Keycloak | 9090 |
| MS1 Patient | 8081 |
| MS2 Appointment | 8085 |
| MS3 E-Prescription | 8083 |
| MS4 Pharmacy | 8001 |
| MS5 Smart | 8090 |
| RabbitMQ Management | 15673 |
| MySQL | 3307 |
| MongoDB | 27018 |

## Vérification

Les huit tests unitaires MS5 sont exécutables avec `python -m unittest -v` dans `Backend/microservices/smart-service` après installation de requirements.txt. Le test GatewaySecurityTest vérifie la sécurité JWT et le proxy OpenAPI. La prévision à 10 h est une extrapolation simple, non une prédiction clinique. Les données indisponibles doivent rester signalées comme telles.
