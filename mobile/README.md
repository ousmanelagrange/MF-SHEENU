# Sheenu mobile (Expo)

## Écrans

| Onglet | Contenu |
|---|---|
| Fil | Publications, réactions, commentaires, sondages et histories |
| Personnes | Liste par préséance, recherche, chargement progressif |
| Arbre | Descendance ou ascendance, profondeur et zoom réglables, toucher une personne ouvre sa fiche |
| Cotisations | Collectes et paiements |
| Plus | Notifications, mémoire, diaspora, parenté, propositions, compte, administration |

Depuis « Plus » : mon compte (profil, mot de passe, sessions), lien de parenté, titres, membres et invitations, données (export GEDCOM, doublons/fusion), journal d'audit, familles, déconnexion. Les écrans d'administration suivent le rôle de la famille connectée.

La fiche d'une personne s'ouvre par-dessus les onglets : identité, lien avec moi, histoire, parents, conjoints, enfants, fratrie.

## Organisation du code

```
App.tsx               polices, session, connexion ou navigation
src/navigation.tsx    pile (familles, onglets, fiche) et onglets
src/screens/          un fichier par écran
src/components/       briques d'interface et icônes
src/treeLayout.ts     mise en page de l'arbre (identique au web)
src/api.ts            client HTTP, jetons conservés sur l'appareil
```

## Lancer

Depuis la racine du dépôt :

```bash
./scripts/sheenu.sh setup
./scripts/sheenu.sh url
```

Le script détecte l'IP LAN, écrit `mobile/.env` avec `EXPO_PUBLIC_API_URL=http://<IP-LAN>:8000`, ajoute l'origine aux CORS de l'API et lance Expo. Ouvrez Expo Go sur le téléphone (même Wi-Fi) et scannez le QR code affiché par `./scripts/sheenu.sh logs mobile`. `localhost` ne fonctionne pas depuis le téléphone.

L'adresse d'API peut aussi être modifiée depuis l'écran de connexion : elle est enregistrée sur l'appareil, testée avec `/health`, et utilisée au prochain lancement. Cela permet d'installer un APK compilé pour la production puis de le pointer vers une API locale sans recompiler. L'APK GitHub utilise par défaut `https://sheenu-api.campusos.cm`.
