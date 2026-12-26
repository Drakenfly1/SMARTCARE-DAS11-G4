# Import du realm SmartCare (local uniquement)

Déposer ici un export privé du realm `SmartCare_Realm` de votre instance Keycloak, contenant les clients et les rôles nécessaires à Pharmacy. Les fichiers JSON sont ignorés par Git : ils peuvent contenir des secrets, des utilisateurs et des informations d'authentification.

Pour un environnement de démonstration, utiliser uniquement des utilisateurs de test et des secrets locaux. Ne jamais copier un export de production. Le conteneur Keycloak importe le realm au premier démarrage ; aucun export des collègues n'a été ajouté à cette branche.

Clients requis : `smartcare-frontend` (public, PKCE) et `pharmacy-service` (confidentiel si nécessaire pour les tests Postman). Rôles de client : `pharmacien`, `responsable_pharmacie` (composite), et mapper audience `pharmacy-service` sur les clients concernés. URI de redirection locale : `http://localhost:4200/*`. Web origin : `http://localhost:4200`.

Le thème partagé `smartcare` est disponible dans le conteneur ; il peut être activé dans les paramètres du realm.
