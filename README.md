# monitorfield

Application React Native (Expo) pour monitorfield.

## Prerequis

- Node.js 24+
- npm
- Un compte Expo/EAS (pour les builds Android de production)

## Installation et commandes locales

```bash
npm install
npm run start
```

### Lancer l'application Android

Avant de lancer l'app Android, récupérer les variables d'environnement de développement depuis EAS (écrit le fichier `.env.local`, ignoré par git) :

```bash
npx eas login
npx eas env:pull --environment development
npm run android
```

Commandes utiles:

- `npm run lint`
- `npm run test`
- `npm run test:coverage`

## Build Android de production (Expo EAS)

Le projet utilise EAS Build avec le profil `production` défini dans `eas.json`.

### Build manuel

```bash
npx eas login
npm run build:android:production
```

Ce build produit un Android App Bundle (`.aab`) prêt pour le Play Store.

### Build CI GitHub Actions

Workflow: `.github/workflows/android-production-build.yml`

Déclenchement:

- manuel (`workflow_dispatch`)
- push d'un tag `v*` (ex: `v1.0.0`)

Secret GitHub requis:

- `EXPO_TOKEN`: token Expo avec accès au projet EAS

## Couverture et CodeQL

La couverture est produite par Jest en `coverage/lcov.info`.

Workflow: `.github/workflows/quality.yml`

Le dépôt utilise aussi un workflow CodeQL pour l'analyse de sécurité JavaScript/TypeScript:

- workflow: `.github/workflows/codeql.yml`
- déclenchement: push, pull request, planification hebdomadaire, manuel
- aucun secret n'est requis

## SonarCloud (MTE)

Le projet est prévu pour l'analyse SonarCloud via le bot de l'organisation (GitHub App), sans workflow GitHub dédié.

Configuration du projet:

- `sonar-project.properties`

Fonctionnement attendu:

1. le repository est importé dans SonarCloud (organisation `mtes-mct`),
2. l'analyse automatique SonarCloud est activée,
3. chaque push/PR déclenche l'analyse côté SonarCloud.

Il n'y a pas de secrets Sonar à configurer dans GitHub Actions pour ce mode.

## Notes importantes

- Avant le premier build EAS, initialiser les credentials Android (keystore) via `eas credentials`.
- Le package Android est actuellement `com.anonymous.monitorfield` (à remplacer avant publication officielle).


## Schéma de l'application

```mermaid
flowchart LR
  subgraph BUILD["Build et distribution"]
    GHA["GitHub Actions"] --> EAS["EAS Build (Expo)"]
    EAS -->|"AAB"| PLAY["Google Play Console<br/>dépôt manuel"]
  end

  subgraph PUBLIC["API publiques de l'État"]
    DG["data.gouv.fr<br/>API tabulaire, sans clé"]
    CG["cartes.gouv.fr<br/>WFS Géoplateforme, avec clé"]
  end

  subgraph PHONE["Téléphone Android : app React Native / Expo"]
    SYNC["Synchronisation<br/>tous les 7 jours ou à la demande"]
    DB[("SQLite<br/>zones env. et pêche")]
    TILES["Tuiles vectorielles<br/>fichiers locaux"]
    MAP["Carte MapLibre<br/>fonctionne hors ligne"]
    SYNC -->|"stocke"| DB
    DB -->|"génère"| TILES
    TILES --> MAP
    DB -->|"détails, recherche"| MAP
  end

  subgraph TIERS["Services tiers"]
    SENTRY["Sentry<br/>erreurs"]
    MATOMO["Matomo<br/>stats.beta.gouv.fr"]
    GH["API GitHub<br/>retours utilisateurs"]
    CARTO["CartoCDN<br/>fond de carte"]
  end

  PLAY -->|"installation via le Play Store"| PHONE
  DG -->|"zones environnementales"| SYNC
  CG -->|"zones de pêche"| SYNC
  CG -.->|"zones env., à venir"| SYNC
  CARTO -->|"fond de carte"| MAP
  PHONE -->|"erreurs"| SENTRY
  PHONE -->|"statistiques d'usage"| MATOMO
  PHONE -->|"retours, email facultatif"| GH
```