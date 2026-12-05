# OCEAN: THE DEEP

> *Une rencontre au-delà de l’imagination.*

Un film documentaire interactif, rendu en temps réel dans le navigateur : on descend sous la houle et l'on nage auprès de baleines bleues, de baleines à bosse, d'un grand cachalot et d'orques. En français et en anglais.

[![CI](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml/badge.svg)](https://github.com/estebanbaigts/OCEAN-THE-DEEP/actions/workflows/ci.yml)

![Le groupe de baleines bleues](docs/images/pod.jpg)

| La mère et son baleineau | Sous le ventre |
| --- | --- |
| ![Mère et baleineau](docs/images/calf.jpg) | ![Contre-plongée](docs/images/beneath.jpg) |
| **Le souffle** | **Le sondage** |
| ![Une baleine souffle en surface](docs/images/blow.jpg) | ![La caudale ruisselante](docs/images/flukes.jpg) |
| **La ligne d'eau** | **Temps couvert** |
| ![La baleine vue à travers la surface](docs/images/surface.jpg) | ![La mer sous les nuages](docs/images/overcast.jpg) |

**En ligne : <https://estebanbaigts.github.io/OCEAN-THE-DEEP/>**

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
- **Les Géants** : des baleines à bosse (le modèle 3D d’une femelle juvénile), dont une roule lentement sur elle-même, une autre monte respirer.
- **Les Abysses** : une plongée de 180 à 700 m où la lumière s’éteint, plancton, méduses et colonies bioluminescents, poissons à photophores (tous générés par le code), et un grand cachalot qui sort du noir et descend lentement, que l’on peut sélectionner d’un clic et suivre ; ses clics sont **synthétiques**.
- **Les Orques** : une famille de cinq orques dont un jeune, près de la surface : nage serrée qui change de formation, jeux, remontées échelonnées avec souffles et éclaboussures, et une sortie de tête à la verticale. Le tout est mis en scène, sans aucun enregistrement d’orque.
- **Film d'ouverture** synchronisé par GSAP, quatre modes de caméra et un passage à la surface.
- **Fiche espèce** avec sources scientifiques.
- **Écran de fin** : une fois Les Orques regardées jusqu’au bout, une invitation à contacter l’auteur, affichée une seule fois par visite.
- **Son** : ambiance sous-marine, houle et chants de baleine bleue (dans Le Grand Bleu seulement) à partir d'enregistrements réels, jamais lancé sans action du visiteur.

## Commandes

| Action | Contrôle |
| --- | --- |
| Suivre une baleine | cliquer dessus, ou `2` |
| Cinéma / Observation / Exploration | `1` / `3` / `4` |
| Tourner autour, zoomer (Suivre) | glisser, molette ou pincement |
| Nager (Explorer) | `ZQSD` (`WASD` sur QWERTY) ou flèches, `A`/`E` (`Q`/`E`), `Maj` pour accélérer ; molette ou pincement |
| Météo / Son / Plein écran / Masquer l'interface | `T` / `M` / `F` / `H` |

Sur écran tactile, les commandes s'effacent après 5 secondes ; un toucher sur l'eau les rappelle ou les renvoie.

## Stack

React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, GSAP, Zustand, GLSL.

## Documentation

- [Direction artistique et narration](docs/DIRECTION.md)
- [Architecture technique](docs/ARCHITECTURE.md)
- [Ressources 3D et audio](docs/ASSETS.md)

## Performance

Mesurée uniquement sur un Mac à puce M3 : dans Le Grand Bleu, chaque niveau de qualité dépasse 55 images par seconde ; les autres zones n’ont été vérifiées qu’avec un navigateur sans affichage. **Aucune mesure sur un téléphone réel** : le profil léger et le réglage automatique de résolution visent au moins 40 images par seconde, ce qui reste à vérifier (`?fps` en mode développement).

Chaque zone n’est téléchargée qu’à sa première visite. Modèle et textures : environ 9,7 Mo pour Le Grand Bleu (chargé dès l’ouverture), 4,7 Mo pour Les Géants, 4,4 Mo pour Les Abysses, 2,5 Mo pour Les Orques ; le son (1,7 Mo au plus) n’est chargé que s’il est activé.

## Limites connues

- Le baleineau est le modèle adulte réduit et recoloré.
- La physique des éclaboussures est simplifiée : l'animal agit sur l'eau, pas l'inverse.
- Quatre zones sont construites : Le Grand Bleu, Les Géants, Les Abysses et Les Orques.
- Les cinq orques sont un seul modèle à des tailles différentes : même aileron recourbé pour toutes, pas de mâle adulte. Elles sont muettes, et leur coût sur un vrai téléphone n’est pas mesuré.
- Dans les Abysses, la lumière portée sur le cachalot, sa longueur et son trajet relèvent de la mise en scène. Aucun calmar n’apparaît ; le plancton, les méduses, les colonies et les poissons sont des évocations, pas des espèces identifiées.

## Crédits et licences

- Baleine : *"Model 93A - Blue Whale Mesh"* par [DigitalLife3D](https://sketchfab.com/DigitalLife3D), [CC BY-NC 4.0](http://creativecommons.org/licenses/by-nc/4.0/), simplifié et texturé pour ce projet. **Pas d'usage commercial.**
- Cachalot : [*"Animated Sperm Whale"*](https://sketchfab.com/3d-models/animated-sperm-whale-3076676b30294c119ec2065c3bf3dc47) par [Anees Animates](https://sketchfab.com/AneesAnimates), [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), modifié pour ce projet.
- Baleine à bosse : [*"Model 102A - Juvenile Humpback Whale"*](https://sketchfab.com/3d-models/model-102a-juvenile-humpback-whale-c1a4b0acee8c457ea23a32b029c7ac06) par [DigitalLife3D](https://sketchfab.com/DigitalLife3D), [CC BY-NC 4.0](http://creativecommons.org/licenses/by-nc/4.0/), modifié pour ce projet. **Pas d'usage commercial.**
- Orque : [*"Orca Killer Whale"*](https://sketchfab.com/3d-models/orca-killer-whale-7c01c438ff03401d8e77127154c041c7) par [Lippanen](https://sketchfab.com/jaakko.itapalo.edu), [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), modifié pour ce projet.
- Sons : NOAA, National Park Service et Dsw4, domaine public ; bulles, éclaboussures et clics synthétisés. Détail dans [docs/ASSETS.md](docs/ASSETS.md).

## Sources scientifiques

- [NOAA Fisheries, Blue Whale](https://www.fisheries.noaa.gov/species/blue-whale)
- [NOAA Ocean Exploration, Bioluminescence](https://oceanexplorer.noaa.gov/facts/bioluminescence.html)
- [NAMMCO, Sperm Whale](https://nammco.no/sperm-whale/)
- [NOAA Fisheries, Sperm Whale](https://www.fisheries.noaa.gov/species/sperm-whale)
- [NAMMCO, Blue Whale](https://nammco.no/blue-whale/)
- [NAMMCO, Killer Whale](https://nammco.no/killer-whale/)
- [NOAA Fisheries, Killer Whale](https://www.fisheries.noaa.gov/species/killer-whale)
- [Towers et al., *ICES Journal of Marine Science*, 2019](https://repository.library.noaa.gov/view/noaa/62978)
- [Hazen, Friedlaender & Goldbogen, *Science Advances*, 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4646804)
