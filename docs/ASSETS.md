# Ressources 3D et audio

## État actuel

Aucun fichier externe n'est embarqué. La baleine est **sculptée par le code** à partir de proportions publiées, et le son est **synthétisé**. La baleine procédurale est convaincante sous l'eau, mais ce n'est pas un scan ni un modèle d'artiste : un modèle professionnel reste l'étape qui apportera le plus en gros plan.

## Modèles de baleine bleue identifiés (décembre 2026)

Licences et chiffres relevés sur les pages ou l'API Sketchfab, sans téléchargement ni examen des rendus. À revérifier avant usage. Un compte Sketchfab est nécessaire.

| Modèle | Licence | Détail | Remarque |
| --- | --- | --- | --- |
| [Model 93A, DigitalLife3D](https://sketchfab.com/3d-models/model-93a-blue-whale-mesh-51a1e06a393b4817bf5cdbc484a4cddc) | CC BY-NC | 1,1 M faces, 1 texture, non animé | Le plus fidèle trouvé (femelle d'environ 24,5 m). Non commercial. À décimer. |
| [Blue Whale, Textured, Bohdan Lvov](https://sketchfab.com/3d-models/blue-whale-textured-d24d19021c724c3a9134eebcb76b0e0f) | CC BY | environ 2 400 faces, PBR, 1 animation | Usage commercial possible avec crédit, mais peu détaillé de près. |
| [Sculpture haute définition, Bohdan Lvov](https://sketchfab.com/3d-models/blue-whale-1f4421bd151c49df87ff797c252c19d9) | CC BY | 760 000 faces, sans texture | La peau procédurale pourrait l'habiller. |

## Brancher un modèle

1. Exporter un GLB **statique** (sans squelette), axe Y vers le haut, **tête vers +Z**.
2. Le placer dans `public/models/blue-whale.glb`.
3. Recharger : il remplace la baleine procédurale, est remis à 25 m et reçoit la même nage et la même eau.

Limites : seule la texture de couleur est reprise ; les squelettes et les textures KTX2 ne sont pas pris en charge. Si le fichier ne peut pas être lu, la baleine procédurale reste affichée. Créditer l'auteur dans ce fichier et dans le README.

## Modèles à prévoir pour les autres zones

Baleine à bosse, cachalot, orque, rorqual commun, baleine franche : un modèle crédible par espèce, avec licence compatible, avant d'ouvrir la zone correspondante.

## Audio

Déposer un fichier suffit à remplacer la synthèse :

| Fichier | Rôle |
| --- | --- |
| `public/audio/whale-call.mp3` | chant |
| `public/audio/ambience.mp3` | ambiance sous-marine ajoutée en boucle |

Pistes repérées :

- [NOAA PMEL, appels de baleines bleues](https://www.pmel.noaa.gov/acoustics/multimedia.html) : diffusion libre avec citation du NOAA PMEL Acoustics Program, sauf mention contraire.
- [Wikimedia Commons, Blue Whale NE Pacific](https://commons.wikimedia.org/wiki/File:Blue_Whale_NE_Pacific.ogg) : domaine public (NOAA).

Les appels de baleine bleue se situent surtout entre [15 et 40 Hz](https://dosits.org/changes-in-baleen-whale-vocalizations), souvent sous le seuil de l'audition humaine. Beaucoup d'enregistrements publiés sont accélérés (8 à 10 fois) : le signaler s'ils sont utilisés. Le chant synthétisé du projet est une évocation artistique.

Aucune ambiance sous-marine réelle, neutre et clairement libre n'a été trouvée avec un lien direct.
