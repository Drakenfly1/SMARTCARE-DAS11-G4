# Import local du realm SmartCare

Le modèle [SmartCare_Realm.json](../templates/SmartCare_Realm.json) est un import de démonstration inspiré de la branche Appointment, adapté aux clients Pharmacy et ePrescription. Il ne contient aucun secret de client ni mot de passe, hash de mot de passe, jeton ou données réelles. Les clients confidentiels reçoivent un secret généré par Keycloak ; définir les mots de passe de test après import.

Dans PowerShell, depuis Backend, pour un **nouveau** Keycloak Docker indépendant de ton installation existante :

```powershell
Copy-Item .\keycloak\templates\SmartCare_Realm.json .\keycloak\import\SmartCare_Realm.json
```

Les exports JSON du dossier import sont ignorés par Git. Au premier démarrage, Keycloak importe le realm. Si le realm existe déjà, Keycloak ne le remplace pas au démarrage : conserver les comptes et ajouter manuellement les clients/rôles manquants. Ne pas supprimer le realm existant.

Dans Users > Credentials, définir les mots de passe de test pour ahmed, amine, sara (Temporary = Off si Postman Password Credentials est utilisé). Dans Clients > pharmacy-service > Credentials, copier le secret généré uniquement dans Postman ou les variables locales. Dans le client gateway, attribuer manuellement au compte de service le rôle client pharmacy-service/gateway_read si le test Client Credentials est nécessaire.

Pour OpenFeign vers ePrescription, vérifier que le **realm role** PHARMACIEN est attribué à Ahmed et Amine, en plus de leur rôle client Pharmacy. ePrescription lit realm_access.roles, Pharmacy lit resource_access.pharmacy-service.roles. Les rôles DOCTOR, PATIENT, ADMIN sont définis pour l'intégration de test ; seul DOCTOR est attribué à Sara. Le frontend utilise le client public OAuth2 Authorization Code + PKCE S256, origine exacte localhost:4200, mapper audience pharmacy-service.

Le thème smartcare est présent dans Backend/keycloak/themes. Pour un Keycloak IntelliJ/local sans ce thème, copier le dossier smartcare dans son dossier themes ou sélectionner le thème standard.
