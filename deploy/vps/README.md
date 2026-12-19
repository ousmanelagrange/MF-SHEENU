# Déploiement VPS Sheenu

Le déploiement se fait depuis le dépôt GitHub, via **Actions → Déploiement VPS Sheenu → Run workflow**. Le VPS doit être joignable en SSH et les secrets ci-dessous doivent exister dans les paramètres du dépôt.

## Pré-requis sur le VPS

- Docker et Docker Compose installés.
- Caddy installé sur l'hôte, avec `/etc/caddy/Caddyfile`.
- Deux noms DNS (A/AAAA) pointant vers le VPS : `sheenu.campusos.cm` pour le web et `sheenu-api.campusos.cm` pour l'API. Les deux sont déjà les valeurs par défaut des workflows.
- L'utilisateur SSH peut exécuter `sudo` (avec `NOPASSWD`, ou renseigner le secret `VPS_SUDO_PASSWORD`).
- Les ports locaux `9100` (web) et `9101` (API) sont libres. Le workflow les expose uniquement sur `127.0.0.1`, puis Caddy publie en HTTPS.

## Paramètres du dépôt

Variables (`Variables`) :

| Nom | Rôle |
|---|---|
| `VPS_HOST` | Adresse SSH du VPS (par défaut `77.216.161.111`) |
| `VPS_USER` | Utilisateur SSH (par défaut `ousmane`) |
| `SHEENU_WEB_DOMAIN` | Domaine HTTPS du web, sinon `sheenu.campusos.cm` |
| `SHEENU_API_DOMAIN` | Domaine HTTPS de l'API, sinon `sheenu-api.campusos.cm` |
| `SHEENU_API_URL` | Adresse publique de l'API pour l'APK, sinon `https://sheenu-api.campusos.cm` |
| `SHEENU_DEPLOY_ENABLED` | Mettre à `true` pour autoriser le déploiement automatique sur `main` ; sinon lancer le workflow à la main |

Secrets (`Secrets`) :

| Nom | Rôle |
|---|---|
| `VPS_SSH_KEY` | Clé privée SSH de l'utilisateur de déploiement |
| `VPS_SUDO_PASSWORD` | Mot de passe sudo, seulement si `sudo -n` ne suffit pas |
| `SHEENU_POSTGRES_ADMIN_PASSWORD` | Mot de passe du rôle administrateur PostgreSQL du conteneur |
| `SHEENU_POSTGRES_APP_PASSWORD` | Mot de passe du rôle `lignee` : lettres, chiffres, tirets et tirets bas uniquement |
| `SHEENU_JWT_SECRET` | Chaîne aléatoire d'au moins 32 caractères, sans espace ni `#` |
| `ANDROID_KEYSTORE_BASE64` etc. | Signature de l'APK (optionnel mais recommandé) |

Ne jamais committer de mot de passe, clé ou jeton. Le fichier `/opt/sheenu/deploy/vps/.env` est généré sur le VPS avec les droits `600`.

## Déployer

1. Créer les enregistrements DNS `sheenu` et `sheenu-api` dans la zone `campusos.cm`, de type A vers `77.216.161.111` et AAAA vers `2a02:c207:2380:3823::1`.
2. Configurer les secrets du dépôt ; les domaines et l'URL API ont déjà des valeurs par défaut.
3. Onglet **Actions → Déploiement VPS Sheenu → Run workflow**. Les champs sont pré-remplis ; ne les modifier que si les DNS choisis changent.
4. Le workflow clone ou met à jour `/opt/sheenu`, construit les images, applique les migrations, vérifie `https://<api>/health`, puis installe les blocs Caddy marqués `BEGIN SHEENU Manicouagan` et recharge Caddy.

La mise à jour du bloc Caddy est idempotente : une sauvegarde horodatée de `/etc/caddy/Caddyfile` est créée avant modification, et `caddy validate` doit réussir avant le rechargement.

## Services

- `sheenu-db` : PostgreSQL 16, volume persistant, rôle applicatif `lignee` sans `BYPASSRLS`.
- `sheenu-api` : FastAPI sur `127.0.0.1:9101`, environnement `production`, migrations au démarrage.
- `sheenu-web` : build Vite servi par Nginx sur `127.0.0.1:9100`.
- Médias locaux persistés dans un volume Docker.

## Vérification

```bash
curl -sS https://sheenu-api.campusos.cm/health
curl -sS -o /dev/null -w '%{http_code}\n' https://sheenu.campusos.cm/
docker compose --env-file /opt/sheenu/deploy/vps/.env -f /opt/sheenu/deploy/vps/docker-compose.yml ps
```

`health` doit répondre avec `"rls_enforced": true`. Si la valeur est `false`, l'API se connecte avec un rôle superutilisateur : corriger `DATABASE_URL` puis recréer le conteneur `api`.

## APK

L'APK est construit par **Actions → APK Android → Run workflow**, ou automatiquement sur une étiquette `v*`. Le paramètre `api_url` ou la variable `SHEENU_API_URL` définit l'adresse compilée par défaut. Depuis l'écran de connexion, l'adresse peut aussi être enregistrée sur le téléphone puis testée, ce qui permet de corriger un APK installé sans le recompiler.
