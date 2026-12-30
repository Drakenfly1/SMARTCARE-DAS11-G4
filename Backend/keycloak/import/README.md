# Keycloak import

Docker Compose imports the sanitized realm template at ../templates/SmartCare_Realm.json on first startup. The analytics client secret is supplied from Backend/.env. Never commit exports from a running realm, as they can contain credential material. Existing realms are preserved and must be updated manually; startup import does not overwrite them.
