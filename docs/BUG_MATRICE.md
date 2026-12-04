# Bug dans la matrice — « Oublié mais pas perdu »

> Défi CESI Saint-Nazaire. **À lire après avoir exploré le musée.** *(English summary at the end.)*

## Le projet en bref
« Oublié mais pas perdu » est un musée 3D des réussites de l'humanité, de 2006 à 2046 : une salle par année, 53 événements réels sourcés puis 23 souvenirs du futur imaginés. **Le récit :** en 2046, une IA reconstruit la mémoire de l'humanité, qui s'efface. Le musée est sa reconstruction. **Une reconstruction n'est jamais parfaite** : quelques souvenirs sont revenus corrompus. Ce sont nos « bugs dans la matrice ».

## Nombre d'incohérences : **5**

Toutes sont décrites dans `src/data/glitches.json` (une ligne par anomalie) et lues par `src/world/glitches.js`. Aucune ne clignote, aucune ne bloque la visite, et le parcours au clavier / lecteur d'écran fonctionne toujours.

### 1. La statue sur la tête — salle 2008
- **Où :** salle **2008**, mur du fond, côté gauche : l'exposition « Une chambre forte pour les graines du monde ».
- **Ce qu'on voit :** la statue est posée **sur la tête**, et son socle blanc tient en équilibre dans les airs, au-dessus d'elle. Toutes les autres statues du musée sont à l'endroit.
- **Intention :** 2008 est l'année où le monde financier s'est **retourné** (faillite de Lehman Brothers, exposée dans la même salle). La mémoire de l'IA a « retourné » le souvenir voisin. C'est un indice visuel immédiat, drôle, et lié à l'histoire de la salle.
- **Mécanisme :** `upsideDown` → `Exhibit.jsx` tourne l'objet de 180° et le remonte pour qu'il repose sur sa tête.

### 2. La porte qui boucle — salle 2012
- **Où :** salle **2012**, mur de droite. Survolez la porte avec la souris.
- **Ce qu'on voit :** l'étiquette de la porte annonce **« Avancer vers 2012 → »**. Le bouton de navigation en bas de l'écran, lui, dit correctement « Avancer vers 2013 → », et la porte mène bien à 2013.
- **Intention :** 2012 est l'année où le monde devait « finir » (la fin du calendrier maya). Pendant un instant, la mémoire croit qu'il n'y a pas d'après et que 2012 se répète en boucle. L'incohérence est visible en comparant deux textes de la même interface.
- **Mécanisme :** `doorLoop` → `WorldHUD.jsx`, `shownNextYear()`, uniquement sur l'étiquette de survol (décorative, `aria-hidden`). Le bouton accessible garde la vraie année, donc personne n'est perdu.

### 3. Les chiffres inversés — salle 2019
- **Où :** salle **2019**, cliquez sur l'exposition « Un premier vaccin contre Ebola » pour vous en approcher.
- **Ce qu'on voit :** la légende du gros plan indique **2091** au lieu de 2019. Le titre de la salle, le panneau d'exposition et la frise des années disent tous 2019.
- **Intention :** deux chiffres échangés, la plus banale des erreurs de mémoire (et de saisie). Le vaccin contre Ebola est un souvenir réel, mais l'IA l'a un instant « daté du futur », comme si elle hésitait entre ce qui a eu lieu et ce qu'elle imagine. C'est un clin d'œil au défi Data Detective, qui traque ce genre d'incohérence dans nos données.
- **Mécanisme :** `yearSwap` → `WorldHUD.jsx`, `shownEventYear()`, sur la légende du gros plan seulement.

### 4. Le sablier qui remonte — salle 2020
- **Où :** salle **2020** (par exemple via la frise des années). Regardez **Minute**, la mascotte-sablier, en bas à gauche.
- **Ce qu'on voit :** dans toutes les salles, le sable de Minute tombe vers le bas. En 2020, **il remonte** : le filet coule vers le haut et le sable s'accumule dans le bulbe supérieur.
- **Intention :** 2020, l'année où **le temps s'est arrêté** (confinements, pandémie). Minute dit que chaque grain qui tombe est un souvenir. En 2020, les souvenirs remontent au lieu de s'écouler. En « mouvement réduit », il n'y a pas d'animation, mais le sable reste visiblement en haut.
- **Mécanisme :** `sandUp` → `MinuteFigure.jsx` ajoute la classe `mn-glitch-up` (CSS : `animation-direction: reverse` et les quantités de sable inversées).

### 5. L'année qui hésite — l'intro
- **Où :** dans l'**intro**, quand l'IA obscure lit (et dit à voix haute) « Je vous ai envoyé jusqu'en 2046. » (rejouable avec `?intro` dans l'adresse).
- **Ce qu'on voit :** juste après avoir été lue, l'année **2046** se change une fois en **2064**, avec un léger dédoublement de couleur, pendant un quart de seconde, puis se corrige. Une seule fois par visite.
- **Intention :** c'est la première phrase où l'IA donne une date, et sa mémoire hésite déjà : elle inverse les deux derniers chiffres, comme en 2019. Le visiteur est prévenu dès l'entrée que cette reconstruction n'est pas fiable.
- **Mécanisme :** `introYear` → `src/intro/Intro.jsx` (`glitchedYear()` dans `src/intro/script.js`). La voix et le texte lu par les lecteurs d'écran restent « 2046 » ; en mouvement réduit, l'anomalie reste (un seul changement, aucun clignotement).

## Pourquoi ces choix
- **Discrètes mais identifiables :** chaque anomalie se compare à une référence visible juste à côté. Les autres statues sont à l'endroit, le bouton dit 2013, le titre dit 2019, et Minute coule normalement dans les autres salles.
- **Naturelles dans l'univers :** ce sont des souvenirs corrompus, ce qui est exactement le récit du musée. Chacune est liée à l'histoire de son année (crise, fin du monde, pandémie).
- **Respectueuses :** pas de piège gratuit, pas de flash (≤ 3 changements/s : ici aucun), rien ne bloque la visite, et l'accessibilité est conservée.

## Pour les modifier
Éditez `src/data/glitches.json` (`type`, `year`, `eventId`, `shownYear`, `note`). Les tests `src/world/glitches.test.js` vérifient que chaque anomalie pointe vers une vraie salle et un vrai événement.

---

**English summary.** 5 anomalies, framed as memories that came back corrupted while a 2046 AI rebuilds humanity's memory:
1. **2008:** the seed-vault statue stands on its head (the year finance turned upside down).
2. **2012:** the next door's hover label says "Forward to 2012" (the "end of the world" year loops), while the button says 2013.
3. **2019:** the Ebola-vaccine close-up caption reads 2091 (swapped digits).
4. **2020:** Minute's sand flows upwards (the year time stood still).
5. **Intro:** while the obscure AI reads "2046", the year flickers once to 2064, then corrects itself.

Each one can be checked against a visible reference, has no flashing, and keeps keyboard and screen-reader use intact.
