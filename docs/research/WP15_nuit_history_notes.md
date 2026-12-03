# WP15 — Les 20 Nuits de l'Info : notes de recherche
*Ahmed · données dans `nuit_history.json` (à copier en `src/data/nuit_history.json`).*

## Ce qui est confirmé
- **La première édition est celle de 2007**, pas 2006. Elle a réuni 202 étudiants et elle est née de l'initiative d'enseignants de Mulhouse et de Sophia Antipolis. Source : Société informatique de France, bulletin 1024 (https://1024.socinfo.fr/2020/04/1024_15_2020_107.pdf), qui confirme les 202 de la page d'archive. La 10e édition est 2016, la 13e est 2019, la 20e est 2026 : tout est cohérent.
- **Les 19 éditions 2007 à 2025** viennent des pages d'archives officielles `https://www.nuitdelinfo.com/archives/AAAA` (2012 : `https://nuitdelinfo.com/nuitinfo/editions_precedentes:2012`). Je les ai toutes ouvertes.
- **2025 :** le titre du sujet vient du PDF officiel (https://www.nuitdelinfo.com/materiel_communication/2025/LaNuitDeLInfo2025-Sujet.pdf).
- **2026 :** dates et sujet viennent du document que vous avez partagé. Les chiffres ne seront publiés qu'après la nuit.

## Croissance (calculs de moi, à citer comme tels)
| | 2007 | 2025 | facteur |
|---|---|---|---|
| Participants | 202 | 6 177 | environ ×30,6 |
| Équipes | 23 | 903 | environ ×39,3 |
| Hubs | 9 | 79 | environ ×8,8 |

- Le record de participants est celui de 2025 (6 177).
- **2020** est la seule baisse nette : 1 308 participants contre 4 185 en 2019. La page ne donne pas la raison, donc on ne l'écrit pas.
- Dans « équipes » de 2025, le chiffre est celui du défi national.

## Gagnants du défi national
Six éditions sur dix-neuf l'indiquent sur la page : 2012, 2016, 2017, 2018, 2023, 2025. Pour les autres, la page ne cite que des vainqueurs de défis partenaires, donc `national_winner` vaut `null`. On ne comble pas ce vide.

## Points à vérifier ou à ne pas écrire
1. **2007, 2012, 2015, 2020 :** les statistiques et les listes de la page ne sont pas d'accord entre elles (voir le champ `note`). Je garde les chiffres de la rubrique « statistiques ».
2. **2014 :** le thème et le sujet n'ont pas la même formulation sur la page.
3. **2026 :** « deux anciens sujets et un nouveau » : à lire sur la page du sujet pour savoir lesquels.
4. **Un article de 2020** (« plus de 4 000 participants, 110 écoles, 50 défis ») arrondit l'édition 2019 ; la page d'archive donne 4 185, 107, 52. On garde la page.
5. Les titres de sujets sont ceux affichés par le site ; je ne les ai pas réécrits.

## Idées pour la salle cachée
- Un couloir de 20 portes, une par édition. La porte 2026 est vide et se remplit après la nuit, ce qui colle à l'histoire du sujet.
- Une courbe des participants avec son tableau HTML (accessibilité) : un graphique = une métrique.
- Filtre « sujets » : sociétal, environnement, humanitaire, numérique responsable.
- Rappel : la salle ne contient que du réel (`fictional: false`). Rien de futur.
