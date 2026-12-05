# Ressources 3D et audio

## Modèle de baleine bleue

> This work is based on ["Model 93A - Blue Whale Mesh"](https://sketchfab.com/3d-models/model-93a-blue-whale-mesh-51a1e06a393b4817bf5cdbc484a4cddc) by [DigitalLife3D](https://sketchfab.com/DigitalLife3D) licensed under [CC-BY-NC-4.0](http://creativecommons.org/licenses/by-nc/4.0/).

**Usage non commercial uniquement.** Cette restriction s'applique au contenu de `public/models/blue-whale/` et donc au site tel qu'il est distribué.

Précision reçue par courriel de Duncan Irschick (Digital Life) le 5 décembre 2026, pour la baleine bleue et la baleine à bosse : se servir du site pour présenter son travail de création web ne pose pas de problème, tant que les modèles ne sont pas vendus ni utilisés dans un film commercial. La licence reste CC BY-NC 4.0 : toute autre exploitation commerciale demande un nouvel accord.

Le modèle a été modifié par `scripts/prepare-whale.mjs` :

| Fichier | Contenu |
| --- | --- |
| `lod0.glb`, `lod1.glb`, `lod2.glb` | maillage simplifié de 1,13 million à environ 130 000, 36 000 et 23 000 triangles |
| les mêmes `.glb` | poids des deux mâchoires, pour ouvrir la gueule |
| `normal.jpg` | relief de l'original, cuit en normales dans l'espace de l'objet |
| `albedo.jpg` | peau peinte par le script : le modèle d'origine n'a pas de texture |

Pour régénérer les fichiers (il faut `ffmpeg` et l'export glTF téléchargé depuis Sketchfab) :

```bash
node scripts/prepare-whale.mjs ~/Downloads/model_93a_-_blue_whale_mesh
```

Le baleineau et les jeunes sont le même modèle à une autre échelle, avec une peau plus unie. Ce n'est pas une anatomie de baleineau.

## Modèle de baleine à bosse (les Géants)

> This work is based on ["Model 102A - Juvenile Humpback Whale"](https://sketchfab.com/3d-models/model-102a-juvenile-humpback-whale-c1a4b0acee8c457ea23a32b029c7ac06) by [DigitalLife3D](https://sketchfab.com/DigitalLife3D) licensed under [CC-BY-NC-4.0](http://creativecommons.org/licenses/by-nc/4.0/).

**Usage non commercial uniquement**, comme pour la baleine bleue : cela vaut pour `public/models/humpback-whale/`.

Modifié par `scripts/prepare-humpback.mjs` :

| Fichier | Contenu |
| --- | --- |
| `lod0.glb`, `lod1.glb`, `lod2.glb` | corps et fanons simplifiés de 3,67 millions à environ 85 000, 30 000 et 7 000 triangles, poids des nageoires pectorales ; yeux dans les deux premiers niveaux |
| `albedo.jpg` | texture d’origine réduite de 8192 à 2048 px et assombrie |
| `normal.jpg` | relief d’origine (maillage et carte de normales) recuit dans l’espace de l’objet, 2048 px |

```bash
node scripts/prepare-humpback.mjs <dossier contenant scene.gltf>
```

Le modèle représente une **femelle juvénile**, et l’interface le dit. Les quatre animaux de la zone sont ce même modèle à des échelles légèrement différentes. La longueur de 10 m, la lente rotation sur elle-même, les trajectoires et le rythme des respirations sont des choix de mise en scène, pas des mesures. Les faits affichés viennent de NAMMCO et de NOAA Fisheries (liens dans la fiche espèce).

Aucun chant de baleine à bosse n’est fourni : les appels de baleine bleue sont coupés dans cette zone, où l’on n’entend que l’ambiance, le souffle et les bruits d’eau.

## Modèle de grand cachalot (les Abysses)

> This work is based on ["Animated Sperm Whale"](https://sketchfab.com/3d-models/animated-sperm-whale-3076676b30294c119ec2065c3bf3dc47) by [Anees Animates](https://sketchfab.com/AneesAnimates) licensed under [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/).

Usage commercial permis par cette licence, auteur crédité. La licence est copiée dans `public/models/sperm-whale/`.

Modifié par `scripts/prepare-sperm.mjs` :

| Fichier | Contenu |
| --- | --- |
| `lod0.glb`, `lod1.glb`, `lod2.glb` | maillage pris en pose de repos (84 000 triangles à l’origine), simplifié à environ 70 000, 24 000 et 7 000 triangles ; poids des nageoires pectorales tirés du squelette |
| `albedo.jpg` | texture de peau d’origine à 2048 px, hautes lumières adoucies |
| `normal.jpg` | maillage et carte de normales d’origine recuits dans l’espace de l’objet |

```bash
node scripts/prepare-sperm.mjs <dossier contenant scene.gltf>
```

Les animations d’origine ne sont pas reprises : l’animal nage avec la même onde que les autres. La longueur de 15 m, le trajet, la vitesse de plongée et l’éclairage (lampe et contre-jour froid) sont de la mise en scène. Les faits affichés viennent de NAMMCO et de NOAA Fisheries (liens dans la fiche espèce).

## Modèle d’orque (les Orques)

> This work is based on ["Orca Killer Whale"](https://sketchfab.com/3d-models/orca-killer-whale-7c01c438ff03401d8e77127154c041c7) by [Lippanen](https://sketchfab.com/jaakko.itapalo.edu) licensed under [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/).

Usage commercial permis par cette licence, auteur crédité. La licence est copiée dans `public/models/orca/`.

Modifié par `scripts/prepare-orca.mjs` :

| Fichier | Contenu |
| --- | --- |
| `lod0.glb`, `lod1.glb`, `lod2.glb` | maillage d’origine (environ 27 000 triangles), puis environ 11 000 et 4 000 ; poids des nageoires pectorales déduits de la forme, le modèle n’ayant pas de squelette |
| `albedo.jpg` | texture d’origine à 2048 px, assombrie ; teintes roses repeintes (noir sous les nageoires, gris pâle sous la caudale et le menton), yeux foncés, noirs relevés |
| `normal.jpg` | relief d’origine recuit dans l’espace de l’objet |

```bash
node scripts/prepare-orca.mjs <dossier contenant scene.gltf>
```

La brillance de la peau est réduite par rapport au matériau d’origine (le vernis n’est pas repris). Les cinq animaux sont ce même modèle à des échelles de 0,55 à 1,08 (6 m à l’échelle 1). Les rôles, les formations, le jeu, les respirations et la sortie de tête relèvent de la mise en scène, et la fiche le dit. Les faits affichés viennent de NAMMCO, de NOAA Fisheries et de Towers et al. (liens dans la fiche espèce).

**Aucun enregistrement d’orque n’est fourni** : aucun appel n’est joué dans cette zone. On y entend l’ambiance, les bruits d’eau et le même souffle enregistré (de baleine à bosse) que dans les autres zones.

## Audio

Tous les enregistrements ont été recadrés, filtrés, normalisés et convertis en MP3.

| Fichier | Origine | Licence | Remarque |
| --- | --- | --- | --- |
| `whale-call-1.mp3` | [Blue Whale NE Pacific](https://commons.wikimedia.org/wiki/File:Blue_Whale_NE_Pacific.ogg), NOAA | domaine public | accéléré (environ 10 fois) : les appels réels sont presque inaudibles |
| `whale-call-2.mp3` | [Blue Whale West Pacific](https://commons.wikimedia.org/wiki/File:Blue_Whale_West_Pacific.ogg), NOAA | domaine public | accéléré |
| `whale-call-3.mp3` | [Blue whale atlantic1](https://commons.wikimedia.org/wiki/File:Blue_whale_atlantic1.ogg), NOAA | domaine public | accéléré |
| `whale-call-4.mp3` | [Blue Whale South Pacific](https://commons.wikimedia.org/wiki/File:Blue_Whale_South_Pacific.ogg), NOAA | domaine public | accéléré |
| `ambience.mp3`, `blow.mp3` | [Humpback whale wheezeblow](https://commons.wikimedia.org/wiki/File:Humpback_whale_wheezeblow.ogg), hydrophone du National Park Service à Glacier Bay | domaine public | le souffle est celui d'une baleine à bosse |
| `surface.mp3` | [Waves](https://commons.wikimedia.org/wiki/File:Waves.ogg), Dsw4 | domaine public | rive du lac Ontario, pas l'océan |

Les bulles et le fracas des éclaboussures sont synthétisés.

**Les clics entendus dans les Abysses sont synthétiques** (`clickTrain` dans `src/audio/AudioEngine.ts`) : de brèves bouffées de bruit filtrées, espacées puis resserrées. Ce n’est ni un enregistrement de cachalot ni un modèle acoustique. L’interface le signale (« Clics synthétiques »).

## Les Abysses

Hormis le cachalot, aucun fichier : plancton, méduses, colonies, poissons à photophores et neige marine sont générés par le code (`src/scene/life/`). Ce sont des évocations, sans prétention d’identifier des espèces.

Les appels de baleine bleue se situent surtout entre [15 et 40 Hz](https://dosits.org/changes-in-baleen-whale-vocalizations).
