# Google Play : déclaration de la position précise

L'application demande `ACCESS_FINE_LOCATION`. Google impose de justifier cet usage dans la Play Console. Ce document
contient le texte à y reporter. Le choix technique est expliqué dans
[l'ADR-0002](../adrs/0002-localisation-gps-uniquement.md).

## Calendrier

D'après [la page de Google](https://support.google.com/googleplay/android-developer/answer/17033915), consultée le 15
décembre 2026 :

- **décembre 2026** : le formulaire est disponible dans la Play Console ;
- **27 janvier 2027** : conformité obligatoire. Un report de 60 jours peut être demandé dans la Play Console.

Google ne dit pas clairement si la règle vise toutes les applications ou seulement celles qui ciblent Android 17 (API
37). On déclare dans tous les cas.

## Avant de déclarer

1. Publier une version **sans** `ACCESS_BACKGROUND_LOCATION` sur toutes les pistes actives (production et tests). Cette
   permission demande une déclaration séparée, et l'application ne s'en sert pas.
2. Vérifier que la fiche Play Store présente la position sur la carte comme une fonction principale : Google s'appuie
   dessus pour juger si l'accès est justifié.

## Réponses

Les libellés du formulaire peuvent différer.

### Quelle fonctionnalité utilise la position précise ?

Choisir **suivi en direct** (_live tracking_).

> L'application affiche en continu la position de l'agent sur la carte des zones réglementées (environnement et pêche),
> tant qu'elle est ouverte. L'agent peut aussi centrer la carte sur sa position et lire ses coordonnées. C'est une
> fonction principale : elle permet de savoir, sur le terrain et en mer, quelle réglementation s'applique là où l'on se
> trouve.

### Pourquoi la position approximative ne suffit-elle pas ?

> La position approximative peut être fausse de plusieurs kilomètres. L'agent doit savoir s'il se trouve à l'intérieur
> ou à l'extérieur d'une zone réglementée : une telle erreur donnerait une réponse fausse. De plus, l'application
> s'utilise en mer, sans réseau : seul le GPS y fournit une position, et il exige la permission de position précise.

### Pourquoi le bouton de localisation Android ne suffit-il pas ?

> Ce bouton répond à un besoin ponctuel, à la demande de l'utilisateur. Ici, la position est mise à jour chaque seconde
> pendant que l'agent se déplace, sans action de sa part.

### Utilisation des données

> La position n'est utilisée que lorsque l'application est ouverte, jamais en arrière-plan. Elle ne sert ni à la
> publicité ni à la mesure d'audience.
