# ADR-0001: Recherche des zones réglementaires — index MiniSearch en mémoire et lexique métier

**Date:** 2026-12-08
**Statut:** Proposé

## Contexte

Sur le terrain, les agents cherchent les zones réglementaires (REG) en saisie libre : un lieu
(« St Malo »), une espèce (« CSJ »), un engin (« senne »), une référence réglementaire, une activité
(« survol drone »)… L'application gère deux jeux de données, chacun avec sa propre recherche :

- **Env** : environ 1 300 réglementations, synchronisées depuis data.gouv ;
- **Fish** : la couche WFS de la Géoplateforme.

Les deux sont stockés dans SQLite sur l'appareil et doivent pouvoir être cherchés **hors ligne**.

La recherche précédente (`matchesSearchQuery` dans `RegulatoryAreaFilters.ts`) normalisait la casse et
les accents, puis gardait une zone si **chaque mot de la requête était une sous-chaîne** de ses champs
concaténés. Elle avait ces limites :

- **Aucun classement** : les résultats sortaient dans l'ordre du stockage. Un mot trouvé dans le nom de
  la zone comptait autant qu'un mot trouvé dans une remarque générale.
- **Aucune tolérance aux fautes de frappe**, et aucune abréviation : « csj » ne trouvait pas
  « coquille Saint-Jacques », « st » ne trouvait pas « Saint », « 15tx » ne trouvait pas
  « 15 tonneaux ».
- **Faux positifs dus aux sous-chaînes** : « amp » trouvait « camping », « med » trouvait « médical ».
- **Champs Fish mal indexés** : les champs structurés passaient par `String(...)`, ce qui donne
  `[object Object]` pour les engins, les espèces et les références. Leur contenu n'était donc pas
  cherchable.
- **Le surlignage refaisait sa propre recherche** (`utils/getHighlightSegments.ts`, par sous-chaîne).
  Il pouvait donc différer de ce que la recherche avait réellement trouvé.

## Décision

### 1. Un index plein texte derrière un port du domaine

Un port `RegulatoryAreaSearchIndex` est ajouté au domaine
(`domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex.ts`) :

```ts
search(dataset, query): Promise<{ id, score, matchedTerms }[]>  // les meilleurs d'abord
invalidate(datasets): void
```

Il est implémenté dans l'infrastructure avec **[MiniSearch](https://github.com/lucaong/minisearch) 7.2.0**
(`infrastructure/search/MiniSearchRegulatoryAreaSearchIndex.ts`) et câblé à la racine de composition
(`infrastructure/di/regulatoryAreas.ts`). Les cas d'usage (`getMatchingRegulatoryAreaIds`,
`getRegulatoryAreasInBoundingBox`) ne dépendent que du port.

- **Un index par jeu de données, construit à la demande** à la première recherche sur ce jeu, à partir
  des repositories de résumés (`findAll`), puis gardé en mémoire. Une construction en échec est oubliée
  et retentée à la recherche suivante.
- **Invalidé après une synchronisation** : `syncRegulatoryAreas` appelle
  `invalidate(result.changedDatasets)`, et l'index est reconstruit à la recherche suivante.
- La requête de recherche décide **quelles zones** correspondent et **dans quel ordre**. Les autres
  filtres Env (thèmes, « ajoutées ou modifiées récemment ») restent appliqués dans le domaine, sur les
  zones renvoyées par l'index (`findByIds`).

### 2. Documents indexés et poids des champs

`toSearchDocument.ts` transforme chaque zone en champs texte, chacun avec un poids (boost BM25) :

| Champ Env   | Poids |  | Champ Fish   | Poids |
| ----------- | ----: |--| ------------ | ----: |
| `polyName`  | 3     |  | `zone`       | 3     |
| `layerName` | 2,5   |  | `theme`      | 2     |
| `location`  | 2     |  | `gears`      | 1,5   |
| `refReg`    | 1,5   |  | `species`    | 1,5   |
| `themes`    | 1,5   |  | `references` | 1     |
| `plan`, `resume`, `type` | 1 | | `remarks` | 0,5   |

Les engins et les espèces Fish sont lus champ par champ (code, nom, catégorie, remarques) : leur
contenu devient cherchable. La **façade n'est pas indexée** (`facade` Env, `type` Fish « Reg. MED ») :
ses codes (MED, SA) sont à une lettre de mots courants.

### 3. Normalisation du texte (`searchText.ts`)

Appliquée au texte indexé comme à la requête :

- minuscules, sans accents ni macrons (rāhui → rahui), ligatures développées (œ → oe) ;
- nombres séparés de leur unité (3MN → 3 mn, 15tx → 15 tx) ;
- mots vides français retirés (« zone de mouillage » = « zone mouillage ») ;
- à l'indexation uniquement : un mot composé avec trait d'union est aussi indexé sans trait d'union
  (« inter-préfectoral » est trouvé par « interprefectoral »).

### 4. Règles de correspondance et scores

La requête est découpée en clauses, toutes obligatoires (**ET**). Score de chaque type de
correspondance, par rapport au mot trouvé tel que saisi :

| Correspondance                    | Autorisée quand                     | Facteur de score |
| --------------------------------- | ----------------------------------- | ---------------: |
| Mot exact                         | toujours                            | 1                |
| Synonyme du lexique               | voir §5                             | 0,7              |
| Préfixe (« mouil » → mouillage)   | terme ≥ 3 lettres                   | 0,6              |
| Faute de frappe d'une lettre      | terme ≥ 6 lettres                   | 0,3              |

La correspondance se fait **par mot**, et non plus par sous-chaîne : « amp » ne trouve plus
« camping ».

`EXACT_TERMS` liste des codes et des mots **sans tolérance aux fautes de frappe**, et, pour ceux de
3 lettres ou moins, **sans recherche par préfixe**. Chacun est à une lettre d'un mot de sens
différent : VTM/VNM, AMP/ARP, senne/Seine, flet/filet, merlu/mérou, croc/Cros…

### 5. Un lexique métier pour étendre la requête (`searchLexicon.ts`, `expandSearchQuery.ts`)

`SEARCH_CONCEPTS` est issu de l'analyse du corpus « Env - Dictionnaire » des deux jeux de données.
Seuls les concepts marqués « MVP » y figurent pour l'instant. Chaque concept est limité à un ou aux deux
jeux de données, et comporte :

- des **équivalents**, qui se cherchent les uns les autres (`csj` ⇄ `coquille saint jacques`,
  `st` ⇄ `saint`, `tx` ⇄ `tonneaux`, `amp` ⇄ `aire marine protegee`…) ;
- éventuellement des formes **plus spécifiques**, cherchées par une requête sur le concept mais pas
  l'inverse (`survol` trouve aussi `drone`, `ulm`, `helicoptere`… ; `drone` ne trouve pas tous les
  `survol`).

`expandSearchQuery` lit la requête de gauche à droite et retient, à chaque position, la **forme du
lexique la plus longue**. « coquille saint jacques » devient une seule clause, et « saint » n'est pas
cherché seul. Le résultat est une liste de clauses (ET) d'alternatives (OU), traduite en un arbre de
requête MiniSearch de même forme.

Certains choix viennent des données :

- « tonnes » n'est pas un équivalent de « tx » (une masse, pas une jauge) ;
- « amp » n'est étendu que sur Fish : sur Env, 14 des 21 « AMP » sont des « NB : pas une AMP » ;
- `EXCLUDED_TERMS` exclut « pap » de l'index Env : le mot n'y apparaît que dans des négations
  (« autre que PAP », « hors PAP »).

Le lexique est dans le **domaine**, à part de MiniSearch : il se lit, se teste
(`expandSearchQuery.test.ts`) et s'enrichit sans toucher à l'index.

### 6. Le surlignage utilise les termes trouvés par la recherche

Chaque résultat porte ses `matchedTerms` : les mots indexés que MiniSearch a réellement trouvés
(« mouillage » pour « mouil », « saint » pour « st »). Ils accompagnent la zone (`FoundRegulatoryArea`)
jusqu'à l'écran de détail. Là, `getHighlightSegments` découpe le texte en mots et surligne un mot quand sa
forme indexée fait partie des termes trouvés. L'ancien surlignage par sous-chaîne est supprimé : les
correspondances par préfixe, faute de frappe ou synonyme sont surlignées exactement comme la recherche
les a trouvées.

Une forme du lexique en plusieurs mots est portée comme une seule expression
(« coquille saint jacques » pour « csj »), surlignée seulement là où ses mots se suivent : « csj » ne
surligne pas le « Saint » de « Saint-Nicolas ». La recherche, elle, accepte ces mots dispersés dans les
champs d'une zone : une telle zone est trouvée, mais peut n'avoir aucun surlignage.

### 7. Une requête par jeu de données

`RegulatoryAreaFilters.searchQuery` devient un `Record<RegulatoryAreaDataset, string | undefined>`, qui
remplace `searchQueryEnv`/`searchQueryFish`. `getSearchQuery` et `withSearchQuery` le lisent et le
modifient. Changer de mode conserve les deux recherches.

## Alternatives considérées

- **Garder le filtre par sous-chaîne et lui ajouter des synonymes.** C'était le changement le plus
  petit, mais il n'y aurait toujours eu ni classement ni tolérance aux fautes, et les faux positifs
  (« amp » → camping) seraient restés.
- **SQLite FTS5.** Les données sont déjà dans SQLite, mais FTS5 dépend de la compilation de SQLite sur
  chaque plateforme, n'offre pas de tolérance aux fautes d'une lettre, et les poids par champ comme le
  lexique auraient dû être écrits en SQL. Les jeux de données sont petits (environ un millier de zones
  chacun) : un index en mémoire est peu coûteux à construire et à garder.
- **Autres bibliothèques JS (Fuse.js, FlexSearch, Lunr).** Fuse.js note la similarité de chaînes
  entières et passe mal à l'échelle sur des textes longs. Lunr n'est plus maintenu. MiniSearch n'a aucune
  dépendance et fournit des poids par champ (BM25), des réglages de préfixe et de tolérance par terme,
  des requêtes ET/OU imbriquées, un poids par terme, et renvoie les termes trouvés, dont dépend le
  surlignage.
- **Recherche côté serveur.** Écartée : l'application doit fonctionner hors ligne.

## Conséquences

### Positives

- Les résultats sont classés par pertinence. Abréviations, pluriels, préfixes et petites fautes de
  frappe trouvent ce que l'agent cherche.
- Moins de faux positifs : correspondance par mot, et ni faute de frappe ni préfixe sur les codes
  ambigus.
- Le surlignage vient de la recherche, et non d'une seconde recherche faite à part.
- MiniSearch est derrière un port du domaine. Les cas d'usage sont testés avec l'index réel ; le lexique
  et l'extension de la requête sont testés séparément.

### Négatives / points d'attention

- **Mémoire et latence de la première recherche.** Chaque index est construit en JS à la première
  recherche après le lancement ou après une synchronisation, puis gardé en mémoire. C'est acceptable
  avec la taille actuelle des données. Si cela devient sensible, l'index pourra être construit juste
  après la synchronisation, ou sérialisé (`MiniSearch.toJSON`) sur l'appareil.
- **Le lexique et les listes d'exclusion sont à maintenir.** Ils sont calés sur les données actuelles, et
  doivent être revus quand les jeux de données évoluent, ou quand les agents signalent des zones
  manquantes ou des faux positifs. Chaque nouveau concept ou exclusion doit être justifié par les
  données, avec la raison écrite à côté, comme pour les entrées existantes.
- **Les poids et seuils sont réglés à la main** (poids des champs, 0,7 / 0,6 / 0,3, longueurs minimales
  de 3 et 6). Seuls les tests les couvrent : toute modification doit venir avec un cas de test.
- Une nouvelle dépendance (`minisearch`) à maintenir à jour.
