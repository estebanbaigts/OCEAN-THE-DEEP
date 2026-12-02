# Ressources 3D et audio

## Modèle de baleine

> This work is based on ["Model 93A - Blue Whale Mesh"](https://sketchfab.com/3d-models/model-93a-blue-whale-mesh-51a1e06a393b4817bf5cdbc484a4cddc) by [DigitalLife3D](https://sketchfab.com/DigitalLife3D) licensed under [CC-BY-NC-4.0](http://creativecommons.org/licenses/by-nc/4.0/).

**Usage non commercial uniquement.** Cette restriction s'applique au contenu de `public/models/blue-whale/` et donc au site tel qu'il est distribué.

Le modèle a été modifié par `scripts/prepare-whale.mjs` :

| Fichier | Contenu |
| --- | --- |
| `lod0.glb`, `lod1.glb`, `lod2.glb` | maillage simplifié de 1,13 million à environ 130 000, 36 000 et 23 000 triangles |
| `normal.jpg` | relief de l'original, cuit en normales dans l'espace de l'objet |
| `albedo.jpg` | peau peinte par le script : le modèle d'origine n'a pas de texture |
| `*-1k.jpg` | versions pour téléphone |

Pour régénérer les fichiers (il faut `ffmpeg` et l'export glTF téléchargé depuis Sketchfab) :

```bash
node scripts/prepare-whale.mjs ~/Downloads/model_93a_-_blue_whale_mesh
```

Le baleineau et les jeunes sont le même modèle à une autre échelle, avec une peau plus unie. Ce n'est pas une anatomie de baleineau.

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

Les bulles et le fracas des éclaboussures sont synthétisés. La voix off est décrite dans [VOIX.md](VOIX.md).

Les appels de baleine bleue se situent surtout entre [15 et 40 Hz](https://dosits.org/changes-in-baleen-whale-vocalizations).

## Modèles à prévoir pour les autres zones

Baleine à bosse, cachalot, orque, rorqual commun, baleine franche : un modèle crédible par espèce, avec licence compatible, avant d'ouvrir la zone correspondante.
