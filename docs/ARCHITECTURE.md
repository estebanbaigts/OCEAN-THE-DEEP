# Architecture technique

## Arborescence

```
src/
  app/            composition de l'application
  core/           état (Zustand), horloge, qualité, aléatoire déterministe
  data/           fiches espèces sourcées, bilingues
  i18n/           français et anglais
  narrative/      phrases du film et timeline GSAP d'ouverture
  scene/
    camera/       rig, plans, interpolation, entrées
    ocean/        spectre de vagues, simulation GPU, ciels
    environment/  surface et arrière-plan
    environments/ registre des zones, chargées à la demande
    render/       pipeline de rendu et gouverneur de fluidité
    whale/        modèle, matériau, trajectoire, groupe, respiration
    physics/      sondes de coque, gouttelettes, éclaboussures
    life/         poissons, krill, méduses, neige marine, bulles, souffle
  shaders/        GLSL partagé : milieu aquatique, nage, perturbations
  audio/          paysage sonore et voix off
  ui/             interface
scripts/          préparation du modèle 3D
```

## Principes

**Une seule horloge.** `world.time` pilote tout. Les poses des animaux sont des fonctions pures du temps, ce qui permet à la caméra d'anticiper et aux tests de vérifier.

**Un seul milieu optique.** `shaders/ocean.ts` définit la hauteur de la mer, la couleur de l'eau, l'absorption, les caustiques, le ciel et l'éclairage. Tout ce qui est dessiné les inclut.

**React pour la structure, pas pour les images.** L'état par image vit dans `core/world.ts` et dans des uniforms partagés.

## L'océan

1. `spectrum.ts` : spectre JONSWAP (mer du vent et houle), découpé en cascades sans recouvrement.
2. `OceanSimulation.ts` : évolution du spectre et transformée de Fourier inverse sur le GPU, puis déplacements, pentes et écume persistante.
3. Caustiques : une grille est réfractée à travers les vagues ; la lumière se concentre là où elle se resserre. La même texture éclaire les animaux et forme les rayons.
4. `seaState.ts` : les plus fortes vagues recalculées sur le processeur, pour faire flotter la caméra et déclencher les éclaboussures.

## La surface

- Vue d'en haut : réflexion de Fresnel, éclat du soleil, diffusion dans les crêtes, écume, et **transparence** : le monde sous-marin est d'abord rendu seul, puis lu à travers la surface avec réfraction et absorption.
- Vue d'en bas : fenêtre de Snell et réflexion totale.
- **Ligne d'eau** : pour chaque pixel, un petit verre virtuel devant l'objectif décide s'il est sous l'eau ou dans l'air, ce qui donne les vues mi-dessus mi-dessous avec ménisque.
- Météo : le soleil et la couverture nuageuse modifient ciel, couleur de l'eau, transparence, caustiques et rayons.

## Les baleines

- Nage calculée par sommet (`shaders/swim.ts`) : onde verticale, tangage de la caudale, godille des pectorales, courbure dans les virages.
- Trois niveaux de détail choisis selon la taille apparente.
- Groupe : une trajectoire commune, des postes relatifs et des dérives lentes.
- Respiration : remontée, deux souffles, puis sondage caudale en l'air.

## Physique de l'eau

`physics/hull.ts` place des sondes sur la peau et rejoue la nage sur le processeur. Quand une sonde traverse la surface, des gouttes partent avec la vitesse de la peau, retombent sous la gravité et la traînée de l'air, et laissent des anneaux qui se propagent. La peau qui vient d'émerger ruisselle. La surface reçoit aussi le bourrelet de la coque et un sillage en V.

C'est une physique **simplifiée** et à sens unique : l'animal agit sur l'eau, l'eau ne freine pas sa trajectoire, et il n'y a pas de simulation de fluide complète.

## Rendu

Réfraction (vue depuis l'air seulement) → scène → rayons volumétriques en résolution réduite → bloom → composition (ligne d'eau, gouttes sur l'objectif, ACES, vignettage, grain).

## Performance

- Trois niveaux (`core/quality.ts`) : résolution et nombre de cascades de l'océan, maillages, vie sous-marine, rayons, textures.
- `FrameGovernor` réduit la résolution interne sous 53 images par seconde et descend d'un niveau si cela reste insuffisant, sauf si le visiteur a choisi sa qualité.
- Poissons, méduses et particules sont animés entièrement sur le GPU.
- Chaque zone est un module chargé à la demande.

## ScrollTrigger

Non utilisé : le film est piloté par le temps et la caméra par le visiteur.

## Paramètres de développement

En mode `npm run dev` uniquement :

| Paramètre | Effet |
| --- | --- |
| `?skip` | passe l'introduction |
| `&shot=2&shotTime=7` | choisit un plan et son instant |
| `&time=90` | fixe l'horloge |
| `&freeze` | fige la simulation |
| `?intro=0.57&time=75` | affiche une image du film d'ouverture |
| `&mode=surface` | choisit le mode caméra |
| `&focus=calf` | choisit l'animal suivi |
| `&dip=0.05` | maintient la caméra de surface à cette hauteur au-dessus de l'eau |
| `&quality=low` | choisit la qualité |
| `&lang=fr`, `&overcast` | langue et temps couvert |
| `&clean` | masque l'interface |
| `&fps` | affiche les images par seconde |
