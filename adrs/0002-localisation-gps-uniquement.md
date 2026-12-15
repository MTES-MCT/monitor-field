# ADR-0002: Localisation par GPS uniquement — moteur de localisation MapLibre patché

**Date:** 2026-12-14

**Statut:** Proposé

## Contexte

En mission, les agents sont en mer ou dans des zones sans réseau : la position affichée doit venir du GPS (GNSS) et
fonctionner **hors ligne**. Le ticket [#149](https://github.com/MTES-MCT/monitor-field/issues/149) signale une position
imprécise et instable, et des coordonnées qui mettent longtemps à s'afficher.

Sur Android, la position (point bleu, bouton de localisation, coordonnées) vient de MapLibre
(`@maplibre/maplibre-react-native` 11.3.4). Son moteur de localisation par défaut :

1. choisit le fournisseur Android « meilleur » avec `getBestProvider()`. Sur Android 12+ avec les services Google, c'est
   `fused` ;
2. l'interroge avec l'ancienne API `requestLocationUpdates(provider, interval, distance, …)`, qu'Android sert alors en
   mode **BALANCED** (Wi-Fi, antennes).

**MapLibre n'allume donc pas le GPS de lui-même.** Il n'en profite que si une autre demande haute précision l'allume
(une autre application, par exemple). Mesuré sur un Pixel 9a (Android 17) avec `adb shell dumpsys location`, application
ouverte, fournisseur `gps` à `ProviderRequest[OFF]` dans les deux cas :

- **en ligne, en intérieur** : une position toutes les **30 s** environ, avec la précision du Wi-Fi. L'affichage des
  coordonnées, qui attend une position précise et récente, met jusqu'à 30 s ;
- **en mode avion, Wi-Fi coupé** : une position juste après le passage en mode avion, puis **plus aucune** pendant plus
  de 3 minutes. Les coordonnées ne s'affichent pas.

Le comportement peut varier selon le téléphone et la version d'Android : seul le Pixel 9a a été mesuré.

Le problème est connu en amont et toujours ouvert :
[maplibre-native#3539](https://github.com/maplibre/maplibre-native/issues/3539). Le même diagnostic a été corrigé dans
le SDK de navigation :
[maplibre-navigation-android#247](https://github.com/maplibre/maplibre-navigation-android/pull/247). MapLibre React
Native ne propose que deux moteurs (`locationEngine`) : `default` (celui décrit ci-dessus) et `google` (Google Play
Services). Il n'existe pas d'option « GPS seul ».

## Décision

### 1. Un moteur de localisation GPS seul

`GpsLocationEngineImpl` remplace le moteur par défaut de MapLibre. Il n'utilise que le fournisseur `gps` : ni Wi-Fi, ni
réseau, ni Google Play Services. Il passe par `LocationManagerCompat` et `LocationRequestCompat` (androidx.core), avec
une qualité `HIGH_ACCURACY`. La priorité demandée par MapLibre est volontairement ignorée.

### 2. Appliqué par patch-package

Le changement est un patch de dépendance, avec [patch-package](https://github.com/ds300/patch-package) :
`patches/@maplibre+maplibre-react-native+11.3.4.patch`. Le script `postinstall` le réapplique à chaque `npm install`, y
compris pendant les builds EAS. Fichiers concernés, dans
`node_modules/@maplibre/maplibre-react-native/android/src/main/location-engine-default/org/maplibre/reactnative/location/engine/`
:

- `GpsLocationEngineImpl.kt` (ajouté) ;
- `LocationEngineProvider.kt` (branche le nouveau moteur).

Aucune PR ne sera proposée à MapLibre.

### 3. Côté JS : centrer vite, afficher des coordonnées précises

`src/utils/userPosition.ts` expose deux fonctions, selon le besoin :

- `locateUserToCenterMap()` (bouton de localisation) : accepte toute position récente (30 s au plus), même imprécise. À
  ce niveau de zoom, quelques centaines de mètres ne se voient pas.
- `locateUserForCoordinates()` (affichage des coordonnées) : attend une position précise (50 m au plus) pendant 15 s,
  puis se contente de la dernière position récente.

La règle d'acceptation est une fonction pure (`isAcceptableFix`, `src/utils/gpsFix.ts`). Faute de position après 120 s,
la recherche échoue avec `NoGpsFixError`, envoyée à Sentry avec un diagnostic (nombre de positions reçues, meilleure
précision, âge de la dernière position).

## Alternatives considérées

- **Moteur `google` de MapLibre** (Google Play Services, haute précision). Précis et disponible par simple
  configuration, mais il ajoute une dépendance à Google et mélange Wi-Fi et réseau à la position.
- **GPS avec repli sur le réseau.** Garderait un point approximatif en intérieur, mais réintroduit des positions Wi-Fi
  et antennes imprécises.
- **Requête haute précision `expo-location` en parallèle de MapLibre** (correctif précédent, retiré depuis). Elle
  allumait le GPS par effet de bord, sans que MapLibre le demande. Fragile, et elle passe par Google Play Services.
  C'est l'explication la plus probable du comparatif du 1er décembre, où MapLibre recevait des positions GPS en mode
  avion : les deux demandes tournaient en même temps. On en avait conclu à tort que celle d'`expo-location` était
  inutile.
- **Corriger MapLibre en amont.** Écarté : la correction ne profiterait à l'app qu'après une version de MapLibre, et le
  patch suffit.

## Conséquences

### Positives

- Le GPS est allumé tant que l'application est au premier plan (MapLibre le coupe en arrière-plan) : une position par
  seconde, à ±10 m environ en extérieur, hors ligne.
- Le bouton de localisation centre la carte tout de suite s'il connaît une position récente.
- Les coordonnées s'affichent en moins d'une seconde quand le GPS a une position.
- Aucune dépendance à Google Play Services pour la position.

### Vérification en mode avion

Pixel 9a (Android 17), version release, Wi-Fi coupé, le 15 décembre 2026 :

| Situation                      | Première position | Ensuite                |
| ------------------------------ | ----------------- | ---------------------- |
| Application déjà synchronisée  | 56 s              | une position / seconde |
| Après redémarrage du téléphone | 3,4 s             | une position / seconde |

Les coordonnées s'affichent dans les deux cas. Le redémarrage n'a sans doute pas effacé les données satellites gardées
par le téléphone : un vrai démarrage à froid (téléphone éteint plusieurs jours) reste à mesurer et peut être plus long.

### Négatives / points d'attention

- **Pas de position en intérieur** sans réception satellite (pas de point bleu), par exemple en salle d'opérations.
- **Premier calage lent sans réseau** : sans assistance (A-GPS), il peut prendre de quelques secondes à quelques
  minutes. Le délai d'attente côté JS est de 120 s (`FIX_TIMEOUT_MS`).
- **Le patch peut ne plus s'appliquer après une montée de version de MapLibre.** `postinstall` échoue alors
  (`--error-on-fail`). Si la version change mais que le patch s'applique encore, un simple avertissement s'affiche. À
  chaque montée de version :
  1. vérifier si maplibre-native#3539 est résolu : si MapLibre permet de choisir le fournisseur `gps`, supprimer le
     patch ;
  2. installer la nouvelle version, puis lancer `npm run postinstall` : `npm install <paquet>@<version>` ne le lance
     pas, et laisse MapLibre **sans le patch** ;
  3. si le patch ne s'applique pas, reporter les changements à la main dans `node_modules`, puis le régénérer (commande
     ci-dessous) ;
  4. reconstruire l'application native ;
  5. contrôler sur un téléphone, application ouverte :

     ```bash
     adb shell dumpsys location | grep -A1 "gps provider:"
     # attendu : ProviderRequest[@+1s0ms, HIGH_ACCURACY, WorkSource{... monitorfield}]
     ```

- **Modifier le patch** : éditer les fichiers dans `node_modules`, puis le régénérer en excluant les sorties de build
  Gradle :

  ```bash
  npx patch-package @maplibre/maplibre-react-native --exclude '^android/build/|^package\.json$'
  ```

- **Google Play** : la position précise (`ACCESS_FINE_LOCATION`) doit être justifiée dans la Play Console avant le 27
  janvier 2027. Texte et démarche : [docs/google-play-localisation.md](../docs/google-play-localisation.md). Les
  permissions de localisation en arrière-plan, inutilisées, ont été retirées de `app.json`.
