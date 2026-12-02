# OCEAN: THE DEEP

> *An encounter beyond imagination.*

Un film documentaire interactif, rendu en temps réel dans le navigateur : on descend sous la surface et l'on nage auprès d'une baleine bleue de 25 mètres.

[![CI](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml/badge.svg)](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml)

![La baleine bleue de profil](docs/images/profile.jpg)

| L'œil et les sillons ventraux | Le sillage de la caudale |
| --- | --- |
| ![Gros plan sur l'œil](docs/images/eye.jpg) | ![La caudale](docs/images/flukes.jpg) |
| **Sous le ventre** | **Au-dessus de l'eau** |
| ![Contre-plongée](docs/images/beneath.jpg) | ![La surface](docs/images/surface.jpg) |

## Démarrer

Node 20 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir <http://localhost:5173>.

| Commande | Rôle |
| --- | --- |
| `npm run build` | vérification des types et build de production |
| `npm run preview` | sert le build |
| `npm test` | tests unitaires |

## Ce que contient la première scène

- **Film d'ouverture** synchronisé par GSAP : titre, traversée de la surface, descente, rencontre.
- **Baleine bleue** sculptée par le code : proportions, sillons ventraux, œil, évents, peau marbrée, nage verticale calculée sur le GPU.
- **Océan** en GLSL : houle de Gerstner, fenêtre de Snell, absorption selon la profondeur, caustiques, rayons volumétriques.
- **Vie** : neige marine qui s'écarte au passage de l'animal, bancs de poissons instanciés, bulles à l'expiration.
- **Caméra** : quatre modes, plus un passage à la surface.
- **Fiche espèce** avec sources scientifiques.
- **Son** procédural, jamais lancé sans action du visiteur.

## Commandes

| Action | Contrôle |
| --- | --- |
| Suivre la baleine | cliquer dessus, ou `2` |
| Cinématique / Observation / Exploration | `1` / `3` / `4` |
| Tourner autour, zoomer (Follow) | glisser, molette ou pincement |
| Nager (Explore) | `WASD` ou flèches, `Q`/`E` descendre et monter, `Shift` accélérer |
| Son / Plein écran / Masquer l'interface | `M` / `F` / `H` |

## Stack

React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, postprocessing, GSAP, Zustand, GLSL.

## Documentation

- [Direction artistique et narration](docs/DIRECTION.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Ressources 3D et audio](docs/ASSETS.md)

## Limites connues

- La baleine est procédurale. Elle ne remplace pas un modèle d'artiste en très gros plan ; le chargement d'un [GLB externe](docs/ASSETS.md#brancher-un-modèle) n'a été essayé qu'avec un fichier de test, pas encore avec un modèle d'artiste.
- Le son est synthétisé : aucun enregistrement n'est inclus.
- La narration et les textes à l'écran sont en anglais.
- Les performances ont été observées sur un Mac de développement (60 images par seconde), pas sur mobile ni sur une machine modeste.

## Feuille de route

1. Valider la qualité visuelle de *The Blue* avec un modèle professionnel.
2. The Surface : remontée, souffle, sondage.
3. The Giants, The Abyss, Orca World, une zone à la fois.

## Sources scientifiques

- [NOAA Fisheries, Blue Whale](https://www.fisheries.noaa.gov/species/blue-whale)
- [NAMMCO, Blue Whale](https://nammco.no/blue-whale/)
- [Hazen, Friedlaender & Goldbogen, *Science Advances*, 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4646804)
- [American Cetacean Society, Blue Whale](https://www.acsonline.org/blue-whale) (anatomie)
