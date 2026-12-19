# MF-SHEENU

Plateforme privée de mémoire et d'organisation des grandes familles africaines : arbre généalogique, liens de parenté, titres et préséance, histoires en langues locales, cotisations.

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| [`docs/`](docs) | [Analyse](docs/01-analyse.md), [conception globale](docs/02-conception-globale.md), [conception détaillée](docs/03-conception-detaillee.md), [déploiement](docs/04-deploiement.md), [guide du code](docs/05-guide-du-code.md), [description fonctionnelle](docs/06-description-fonctionnelle.md), [tests et sécurité](docs/07-tests-et-securite.md) |
| [`api/`](api) | API FastAPI + PostgreSQL |
| [`web/`](web) | Application web React + Refine |
| [`mobile/`](mobile) | Application mobile Expo |

## Démarrage local

Prérequis : Docker (PostgreSQL 16), Python **3.12+** (le code utilise `datetime.UTC`), Node 20+ (22 recommandé).

```bash
./scripts/sheenu.sh setup
```

Le script détecte l'IP LAN, écrit les trois fichiers `.env` (API, web, mobile), démarre PostgreSQL sur le port **5433** (5432 peut déjà être occupé), crée les bases `lignee` / `lignee_test` avec un rôle **non superutilisateur** (obligatoire pour la RLS), installe les dépendances, applique les 9 migrations, crée la famille de démonstration, puis lance les trois serveurs.

Gestion courante :

```bash
./scripts/sheenu.sh start        # démarre API + web + mobile
./scripts/sheenu.sh stop         # arrête API + web + mobile (PostgreSQL reste actif)
./scripts/sheenu.sh restart      # redémarre tout
./scripts/sheenu.sh configure    # recalcule l'IP LAN et redémarre les services concernés
./scripts/sheenu.sh status       # ports, conteneurs et URLs
./scripts/sheenu.sh test         # health + login en local et depuis l'IP LAN
./scripts/sheenu.sh logs api     # logs api | web | mobile
```

Compte de démonstration : **demo@lignee.app / Njoya2026!** (529 personnes, 6 générations).

Vérifications :

```bash
curl http://localhost:8000/health          # {"status":"ok",...,"rls_enforced":true}
cd api && .venv/bin/pytest -q              # 107 tests
cd web && npm run build                    # build de production
cd mobile && npm run typecheck
```

Si Python 3.12 n'est pas installé : `python -m pip install --user uv && uv python install 3.12`.

## Mobile sur Android

`./scripts/sheenu.sh setup` (ou `configure`) écrit automatiquement `EXPO_PUBLIC_API_URL=http://<IP-LAN>:8000` dans `mobile/.env` et ajoute cette origine aux CORS de l'API. **Ne laisse pas `localhost`** : sur le téléphone, `localhost` désigne le téléphone, pas ton ordinateur. L'API est bien écoutée sur `0.0.0.0:8000`.

Vérifier depuis le téléphone : `http://<IP-LAN>:8000/health` dans son navigateur doit répondre `{"status":"ok",...,"rls_enforced":true}`.

```bash
./scripts/sheenu.sh url                   # affiche l'IP et toutes les URLs à utiliser
cd mobile && npx expo start               # QR code Expo Go (même Wi-Fi)
cd mobile && npx expo start --android     # émulateur / appareil en USB
```

Émulateur Android : remplacer l'IP par `http://10.0.2.2:8000` dans `mobile/.env`, puis relancer Expo. Production : `https://api.votre-domaine`.

L'APK de production se construit sur GitHub, sans compte Expo : onglet **Actions → APK Android → Run workflow** (adresse de l'API en paramètre), ou en poussant une étiquette `v*`, qui publie l'APK dans les **Releases**. Voir `.github/workflows/android-apk.yml`.

## Déploiement sur un VPS

Voir [`deploy/vps/README.md`](deploy/vps/README.md) pour le déploiement sur le VPS via GitHub Actions (Docker Compose, Caddy TLS, PostgreSQL avec rôle non superutilisateur, secrets non commités). Domaines retenus : `https://sheenu.campusos.cm` pour le web et `https://sheenu-api.campusos.cm` pour l'API. Le modèle historique Render/Neon/Vercel reste décrit dans [`docs/04-deploiement.md`](docs/04-deploiement.md).

Renseigner côté API `DATABASE_URL`, `JWT_SECRET`, `ENVIRONMENT=production`, `CORS_ORIGINS` (HTTPS uniquement), `PUBLIC_WEB_URL`, `PUBLIC_API_URL` ; côté web `VITE_API_URL` au moment du build ; côté mobile `EXPO_PUBLIC_API_URL` au moment du build APK. L'APK permet aussi de remplacer l'adresse de l'API depuis l'écran de connexion et de la tester.

## Avancement

| Phase | Contenu | État |
|---|---|---|
| 1. Cœur | Comptes, familles, invitations, personnes, liens, arbre, parenté, titres, exports | Terminée |
| 2. Gouvernance | Propositions et validation, délégation, import GEDCOM, doublons et fusion, arbre mobile | Terminée |
| 3. Cotisations | Barèmes, collectes, déclarations, validation, tableau transparent, récapitulatif WhatsApp | Terminée |
| 4. Vie sociale | Fil, stories, annonces, sondages, modération, mémoriaux, anniversaires ; réunion de deux familles | Terminée |
| 5. Mémoire | Récits audio et vidéo, transcriptions et traductions relues, albums, frise | Terminée |
| 6. Intégrations | Notifications, rattachement par lien, résumé et rappels WhatsApp, Mobile Money (prêt à brancher), diaspora, mobile hors connexion | Terminée |
| 7. Robustesse | Sécurité renforcée (sessions, verrouillage, débit, médias signés, journaux inaltérables), essai de charge multi-utilisateurs, envois hors connexion synchronisés, supervision de la plateforme avec audit | Terminée |

Le guide utilisateur (pour les membres, responsables et l'opérateur) est tenu à part, dans un document partagé.
