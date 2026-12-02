# OCEAN: THE DEEP

> *Une rencontre au-delà de l’imagination.*

Un film documentaire interactif, rendu en temps réel dans le navigateur : on descend sous la houle et l'on nage auprès d'un groupe de baleines bleues. En français et en anglais.

[![CI](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml/badge.svg)](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml)

![Le groupe de baleines bleues](docs/images/pod.jpg)

| La mère et son baleineau | Sous le ventre |
| --- | --- |
| ![Mère et baleineau](docs/images/calf.jpg) | ![Contre-plongée](docs/images/beneath.jpg) |
| **Le souffle** | **Le sondage** |
| ![Une baleine souffle en surface](docs/images/blow.jpg) | ![La caudale ruisselante](docs/images/flukes.jpg) |
| **La ligne d'eau** | **Temps couvert** |
| ![La baleine vue à travers la surface](docs/images/surface.jpg) | ![La mer sous les nuages](docs/images/overcast.jpg) |

## Démarrer

Node 20 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir <http://localhost:5173>. Pour essayer sur un téléphone du même réseau :

```bash
npm run dev -- --host
```

| Commande | Rôle |
| --- | --- |
| `npm run build` | vérification des types et build de production |
| `npm run preview` | sert le build |
| `npm test` | tests unitaires |

## Ce que contient la scène

- **Océan simulé sur le GPU** : spectre de vagues et transformée de Fourier, écume, caustiques, rayons de lumière, fenêtre de Snell.
- **Surface transparente** par beau temps, voilée par temps couvert, et vues **mi-dessus mi-dessous** à la ligne d'eau.
- **Cinq baleines bleues** dont un baleineau, à partir d'un modèle 3D reconstruit d'après un animal réel.
- **Respiration en surface** : remontée, souffle, sondage caudale en l'air, éclaboussures, ruissellement, anneaux et sillage.
- **Vie** : bancs de poissons, grands pélagiques, essaims de krill, méduses, neige marine, bulles.
- **Film d'ouverture** synchronisé par GSAP, quatre modes de caméra et un passage à la surface.
- **Fiche espèce** avec sources scientifiques.
- **Son** à partir d'enregistrements réels, jamais lancé sans action du visiteur, et un emplacement prêt pour une [voix off](docs/VOIX.md).

## Commandes

| Action | Contrôle |
| --- | --- |
| Suivre une baleine | cliquer dessus, ou `2` |
| Cinéma / Observation / Exploration | `1` / `3` / `4` |
| Tourner autour, zoomer (Suivre) | glisser, molette ou pincement |
| Nager (Explorer) | `ZQSD` (`WASD` sur QWERTY) ou flèches, `A`/`E` (`Q`/`E`), `Maj` pour accélérer ; molette ou pincement |
| Météo / Son / Plein écran / Masquer l'interface | `T` / `M` / `F` / `H` |

## Stack

React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, GSAP, Zustand, GLSL.

## Documentation

- [Direction artistique et narration](docs/DIRECTION.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Ressources 3D et audio](docs/ASSETS.md)
- [Enregistrer la voix off](docs/VOIX.md)

## Performance

Mesurée uniquement sur un Mac à puce M3, où chaque niveau de qualité dépasse 55 images par seconde. **Aucune mesure sur un téléphone réel** : le profil léger et le réglage automatique de résolution visent au moins 40 images par seconde, ce qui reste à vérifier (`?fps` en mode développement).

## Limites connues

- Le baleineau est le modèle adulte réduit et recoloré.
- La physique des éclaboussures est simplifiée : l'animal agit sur l'eau, pas l'inverse.
- Une seule zone est construite. Les quatre autres et les cinq autres espèces restent à faire.
- La voix off n'est pas encore enregistrée.

## Crédits et licences

- Baleine : *"Model 93A - Blue Whale Mesh"* par [DigitalLife3D](https://sketchfab.com/DigitalLife3D), [CC BY-NC 4.0](http://creativecommons.org/licenses/by-nc/4.0/), simplifié et texturé pour ce projet. **Pas d'usage commercial.**
- Sons : NOAA, National Park Service et Dsw4, domaine public. Détail dans [docs/ASSETS.md](docs/ASSETS.md).

## Sources scientifiques

- [NOAA Fisheries, Blue Whale](https://www.fisheries.noaa.gov/species/blue-whale)
- [NAMMCO, Blue Whale](https://nammco.no/blue-whale/)
- [Hazen, Friedlaender & Goldbogen, *Science Advances*, 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4646804)
