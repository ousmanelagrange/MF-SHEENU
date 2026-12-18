# CampusOS — Contexte & déploiement VPS (prod)

> Document de référence pour un humain ou un agent IA. **Ne contient aucun secret** (mots de passe/tokens). Les secrets sont uniquement dans `/opt/campusos/deploy/.env.prod` sur le VPS.

## 1) VPS / accès

- **IP** : `77.216.161.111` (IPv6: `2a02:c207:2380:3823::1`)
- **Utilisateur SSH** : `ousmane` (sudo requis pour certaines opérations système, ex. Caddy)
- **OS** : Ubuntu 24.04.5 LTS
- **Runtime** : Docker `29.10.1`, Docker Compose `v5.8.1`, Git `2.43.0`
- **Reverse proxy** : Caddy installé sur l’hôte, écoute `80/443` (fichier: `/etc/caddy/Caddyfile`, lecture sudo). Caddy proxifie vers les ports localhost des conteneurs.

## 2) DNS / URLs

DNS (A/AAAA) pointent vers `77.216.161.111` :
- `campusos.cm`, `www.campusos.cm` → site vitrine
- `app.campusos.cm` → application web
- `api.campusos.cm` → API (`/api`)
- `auth.campusos.cm` → Keycloak (`/auth`)

URLs prod :
- Site : `https://www.campusos.cm` / `https://campusos.cm`
- Web app : `https://app.campusos.cm`
- API : `https://api.campusos.cm/api` (health: `https://api.campusos.cm/api/actuator/health`)
- Keycloak : `https://auth.campusos.cm/auth`

## 3) Arborescence sur le VPS

```text
/opt/campusos/
├── api/        # git repo (backend Spring Boot)
├── web/        # git repo (frontend React/Refine/Vite)
├── keycloak/   # git repo (thème/config Keycloak + Dockerfile)
├── site/       # git repo (site vitrine)
├── deploy/     # PAS un repo git (fichiers de déploiement prod)
│   ├── docker-compose.prod.yml
│   └── .env.prod                # secrets (chmod 600, NE PAS COMMIT / NE PAS AFFICHER)
├── infra/      # (vide)
├── scripts/    # (vide)
├── backups/    # (vide)
└── apps/       # anciens dossiers (api/dashboard/web) — ne pas utiliser pour le déploiement prod
```

Repos déployés (état constaté) :
| Dossier | Remote | Branche | HEAD constaté |
|---|---|---|---|
| `/opt/campusos/api` | `https://github.com/ousmanelagrange/campusos-backend.git` | `main` | `abbfae1` fix: durcir generation badges personnel |
| `/opt/campusos/web` | `https://github.com/ousmanelagrange/campus-frontend.git` | `main` | `64e1856` fix: corriger lien eleve depuis bulletins |
| `/opt/campusos/keycloak` | `https://github.com/ousmanelagrange/campusos-keycloak.git` | `main` | `321e812` fix: update session lifespan and refine redirect URIs for improved security |
| `/opt/campusos/site` | `https://github.com/ousmanelagrange/campusos-site.git` | `main` | `8d8f5c1` feat: icônes de téléchargement et WhatsApp sur le site |

> Les repos mobile (`campus-mobile`) et desktop (`campus-desktop`) ne sont pas déployés sur le VPS (builds CI/artefacts).

## 4) Fichier de déploiement (source de vérité prod)

- **Compose** : `/opt/campusos/deploy/docker-compose.prod.yml`
- **Env** : `/opt/campusos/deploy/.env.prod` (`chmod 600`)

### Variables présentes dans `.env.prod` (noms uniquement)
- `POSTGRES_PASSWORD`
- `REDIS_PASSWORD`
- `KEYCLOAK_ADMIN`
- `KEYCLOAK_ADMIN_PASSWORD`
- `KEYCLOAK_ADMIN_CLIENT_SECRET`
- `BULLETIN_HMAC_SECRET`
- `MTN_WEBHOOK_SECRET`
- `ORANGE_WEBHOOK_SECRET`

> Ne jamais afficher/imprimer les valeurs. Pour ajouter une variable : éditer `.env.prod` puis recréer le service concerné.

## 5) Docker Compose prod (résumé)

Fichier: `/opt/campusos/deploy/docker-compose.prod.yml` (nom projet: `campusos`)

### Services
- **postgres** (`postgres:16-alpine`, conteneur `campusos-postgres`)
  - DB: `campusos`, user: `campusos`, mdp: `${POSTGRES_PASSWORD}`
  - Volume: `pg_data:/var/lib/postgresql/data`
  - Init SQL: `../api/docker/postgres-init:/docker-entrypoint-initdb.d:ro`
  - Healthcheck: `pg_isready`
- **redis** (`redis:7-alpine`, `campusos-redis`)
  - `--requirepass ${REDIS_PASSWORD}`
  - Healthcheck: `redis-cli ping`
- **keycloak** (build `../keycloak/Dockerfile`, `campusos-keycloak`)
  - `start --optimized --import-realm --proxy=edge --http-enabled=true --hostname=auth.campusos.cm ...`
  - DB Postgres `keycloak` (même serveur postgres, user campusos)
  - Port: `127.0.0.1:8180->8080`
- **api** (build `../api/Dockerfile`, `campusos-api`)
  - Port: `127.0.0.1:8081->8080`
  - Volumes: `api_uploads:/app/uploads`
  - Env importantes:
    - `DATABASE_URL=jdbc:postgresql://postgres:5432/campusos`
    - `REDIS_URL=redis://:${REDIS_PASSWORD}@redis:6379`
    - `KEYCLOAK_JWK_URI=http://keycloak:8080/auth/realms/campusos/protocol/openid-connect/certs` (réseau docker interne)
    - `KEYCLOAK_ISSUER_URI=https://auth.campusos.cm/auth/realms/campusos`
    - `KEYCLOAK_ADMIN_URL=http://keycloak:8080/auth`
    - `KEYCLOAK_REALM=campusos`, `KEYCLOAK_ADMIN_CLIENT_ID=campusos-api`
    - `CORS_ORIGINS=https://app.campusos.cm,https://www.campusos.cm,https://campusos.cm`
    - `APP_BASE_URL=https://api.campusos.cm`
    - `APP_UPLOAD_DIR=/app/uploads`
    - `APP_PIECES_DIR=/app/uploads/pieces-jointes` (**important**: doit être dans le volume monté; sinon upload pièces jointes = 500 `AccessDeniedException`)
- **web** (build `../web/Dockerfile.prod`, `campusos-web`)
  - Port: `127.0.0.1:8083->80`
  - Build args: `VITE_API_URL=https://api.campusos.cm/api`, `VITE_KEYCLOAK_URL=https://auth.campusos.cm/auth`, `VITE_KEYCLOAK_REALM=campusos`, `VITE_KEYCLOAK_CLIENT_ID=campusos-web`
- **site** (build `../site/Dockerfile.prod`, `campusos-site`)
  - Port: `127.0.0.1:8082->80`

### Volumes
- `pg_data` (données Postgres)
- `api_uploads` (uploads/pieces jointes/photos) monté sur `/app/uploads`

### Réseau/ports (localhost uniquement, exposés via Caddy)
- Keycloak: `127.0.0.1:8180`
- API: `127.0.0.1:8081`
- Web: `127.0.0.1:8083`
- Site: `127.0.0.1:8082`

## 6) Commandes de déploiement (à exécuter sur le VPS)

Se connecter :
```bash
ssh ousmane@77.216.161.111
```

### Règle d’or
Toujours utiliser le compose prod **avec** le fichier env :
```bash
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml <commande>
```
> Sans `--env-file`, les variables (ex. `POSTGRES_PASSWORD`) manquent et peuvent casser le déploiement.

### Déployer l’API
```bash
cd /opt/campusos/api
git pull origin main
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml up -d --build api
```

### Déployer le web
```bash
cd /opt/campusos/web
git pull origin main
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml up -d --build web
```

### Déployer le site
```bash
cd /opt/campusos/site
git pull origin main
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml up -d --build site
```

### Déployer Keycloak (attention: sensible)
```bash
cd /opt/campusos/keycloak
git pull origin main
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml up -d --build keycloak
```

### Tout reconstruire (rare)
```bash
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml up -d --build
```

## 7) Vérifications / diagnostic

```bash
# état des conteneurs
docker compose --env-file /opt/campusos/deploy/.env.prod -f /opt/campusos/deploy/docker-compose.prod.yml ps

# logs
docker logs --since 10m campusos-api
docker logs --since 10m campusos-web
docker logs --since 10m campusos-keycloak

# health API
curl -sS https://api.campusos.cm/api/actuator/health

# ports locaux
ss -ltnp | grep -E '8081|8082|8083|8180'
```

## 8) Workflow Git (convention projet)

- Travailler sur `develop`, puis merger dans `main` pour déploiement prod.
- Pas de push direct sur `main` sauf nécessité validée.
- Repos source:
  - Backend: `https://github.com/ousmanelagrange/campusos-backend.git` (local: `campusos-api`)
  - Frontend web: `https://github.com/ousmanelagrange/campus-frontend.git` (local: `campusos-web`)
  - Keycloak: `https://github.com/ousmanelagrange/campusos-keycloak.git`
  - Site: `https://github.com/ousmanelagrange/campusos-site.git`
  - Desktop: `https://github.com/ousmanelagrange/campus-desktop.git` (non déployé VPS)
  - Mobile: repo `campus-mobile` (non déployé VPS)

## 9) Points d’attention / incidents connus

- **Uploads pièces jointes / photos identité (personnel)** : l’API écrit les pièces jointes dans `APP_PIECES_DIR` (défaut `${app.upload.dir}/../pieces-jointes` = `/app/pieces-jointes` dans le conteneur, non monté). En prod, définir `APP_PIECES_DIR=/app/uploads/pieces-jointes` (volume monté). Sinon erreur 500 `java.nio.file.AccessDeniedException: /app/pieces-jointes`.
- **`/opt/campusos/deploy` n’est pas un repo git** : toute modif du compose/env prod est locale au VPS (à documenter/reporter dans l’infra versionnée si elle existe ailleurs).
- **Caddy** : config hôte `/etc/caddy/Caddyfile` (sudo). Si 502/404 côté domaine, vérifier Caddy + mapping vers 8081/8082/8083/8180.
- **Keycloak** : en mode `--optimized --import-realm`; changements realm/thème via image/repo keycloak puis rebuild.
- **Builds Docker** : `web` et `api` peuvent prendre plusieurs minutes (pnpm build / mvn package). Ne pas conclure à l’échec sur un simple timeout SSH; vérifier `docker compose ... ps` et `docker images`.
- **Desktop (.deb)** : charge `https://app.campusos.cm`. Auth web/Keycloak; pas de backend local. Après changement web/SW, purger cache SW côté client.
- **Sécurité** : ne jamais committer `.env.prod`, secrets, tokens, ou dump contenant des identifiants.

## 10) Checklist rapide après déploiement

1. `docker compose ... ps` → services `Up` (postgres/redis healthy).
2. `curl -sS https://api.campusos.cm/api/actuator/health` → `{"status":"UP"}`.
3. Ouvrir `https://app.campusos.cm` et vérifier login.
4. Tester l’action corrigée (ex: badge personnel, upload photo, lien bulletin).
5. En cas d’erreur 500: récupérer la stacktrace exacte avec `docker logs --since 10m campusos-api`.
