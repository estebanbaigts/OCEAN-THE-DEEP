# Architecture technique

## Arborescence

```
src/
  app/            composition de l'application
  core/           état (Zustand), horloge, qualité, aléatoire déterministe
  data/           fiches espèces sourcées
  narrative/      textes et timeline GSAP d'ouverture
  scene/
    camera/       rig, plans, interpolation, entrées
    environment/  ciel/eau, surface, neige marine, bulles, poissons
    environments/ registre des zones, chargées à la demande
    effects/      rayons volumétriques et post-traitement
    whale/        anatomie, géométrie, matériau, trajectoire, modèle externe
  shaders/        GLSL partagé : milieu aquatique, nage, vagues
  audio/          paysage sonore Web Audio
  ui/             interface
```

## Principes

**Une seule horloge.** `world.time` pilote tout. La pose de la baleine est une fonction pure du temps (`whale/motion.ts`), ce qui permet à la caméra d'anticiper son passage et aux tests de la vérifier.

**Un seul milieu optique.** `shaders/ocean.ts` définit la couleur de l'eau, l'absorption, les caustiques et l'éclairage. Le décor, la baleine, les poissons et les bulles l'incluent tous : la brume correspond toujours au fond.

**React pour la structure, pas pour les images.** L'état par image vit dans `core/world.ts` et dans des uniforms partagés. Zustand ne contient que ce que l'interface affiche.

## La baleine

1. `anatomy.ts` : profil par stations, interpolation cubique monotone, bouche, œil, évents.
2. `whaleGeometry.ts` : corps lofté, nageoires, caudale et dorsale construites comme des profils d'aile.
3. `shaders/swim.ts` : onde verticale dont l'amplitude croît vers la queue, tangage de la caudale, godille des pectorales, courbure dans les virages. Calculé sur le GPU.
4. `whaleMaterial.ts` : peau procédurale (marbrures, cicatrices, sillons ventraux anti-aliasés), sans texture ni couture UV.

## Rendu

Scène → rayons volumétriques par ray marching avec occlusion par la profondeur → bloom → tone mapping ACES → vignettage et grain.

## Performance

- Trois niveaux de qualité (`core/quality.ts`) : densité de maillage, particules, poissons, pas de ray marching, résolution.
- `PerformanceMonitor` réduit la résolution quand la cadence baisse.
- Poissons en instancing, particules et bulles en un seul appel de dessin chacune.
- Chaque zone est un module chargé à la demande (`environments/registry.ts`).
- Géométries et matériaux libérés au démontage.

Les textures compressées (KTX2) et les niveaux de détail arriveront avec les modèles 3D d'artistes ; la scène actuelle n'utilise aucune texture.

## ScrollTrigger

Non utilisé dans cette scène : le film est piloté par le temps et la caméra par le visiteur, rien ne gagne à être lié au défilement. Il sera introduit si un chapitre documentaire à faire défiler est ajouté.

## Paramètres de développement

En mode `npm run dev` uniquement :

| Paramètre | Effet |
| --- | --- |
| `?skip` | passe l'introduction |
| `&shot=2&shotTime=7` | choisit un plan et son instant |
| `&time=90` | fixe l'horloge |
| `&freeze` | fige la simulation |
| `?intro=0.57&time=75` | affiche une image du film d'ouverture |
| `&mode=follow` | choisit le mode caméra |
| `&clean` | masque toute l'interface, pour les captures |
