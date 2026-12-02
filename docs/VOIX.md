# Enregistrer la voix du documentaire

Le film cherche un enregistrement pour chaque phrase. S'il existe, il est lu à l'affichage du sous-titre, le reste du son s'efface, et le sous-titre reste à l'écran jusqu'à la fin. S'il manque, le sous-titre s'affiche seul.

## Où déposer les fichiers

`public/audio/voice/fr/<identifiant>.mp3` pour le français, `public/audio/voice/en/<identifiant>.mp3` pour l'anglais.

## Texte à lire

| Fichier | Français | Anglais |
| --- | --- | --- |
| `arrival.mp3` | Quelque part sous la surface, un géant se déplace. | Somewhere beneath the surface, a giant is moving. |
| `reveal.mp3` | La baleine bleue. Le plus grand animal connu à avoir jamais vécu sur Terre. | The blue whale. The largest animal ever known to have lived on Earth. |
| `calf.mp3` | À ses côtés, son baleineau suit le rythme. | At her side, a calf keeps pace. |
| `krill.mp3` | Elle se nourrit presque exclusivement de krill, l’une des plus petites proies qui soient. | Its diet is almost exclusively krill, among the smallest of prey. |
| `flukes.mp3` | Chaque lent battement de sa caudale la porte plus loin dans le bleu. | Each slow stroke of the flukes carries her further into the blue. |
| `recovery.mp3` | La chasse a décimé leurs populations. Aujourd’hui, elles remontent peu à peu. | Whaling greatly reduced their numbers. Today they are rising again. |
| `breath.mp3` | Puis, tôt ou tard, il faut remonter respirer. | Then, one by one, they must return to the air. |

Pour changer une phrase, modifier `src/narrative/script.ts` et ce tableau.

## Conseils de prise de voix

- Une pièce petite et meublée (un dressing convient très bien), loin des ventilateurs.
- Micro ou téléphone à une vingtaine de centimètres, légèrement de côté pour éviter les souffles.
- Un ton calme et lent, avec un court silence avant et après chaque phrase.
- Un fichier par phrase, en WAV ou M4A si c'est plus simple : la conversion en MP3 mono est faite ensuite.

## Conversion

```bash
ffmpeg -i prise.m4a -ac 1 -af "highpass=f=70,loudnorm=I=-16:TP=-1.5" -b:a 96k public/audio/voice/fr/arrival.mp3
```
