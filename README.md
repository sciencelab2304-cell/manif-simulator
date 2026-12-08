# Manif Simulator

Jeu de manifestation en vue à la première personne (PEGI 18), jouable dans le navigateur.
Six cartes dans de grandes villes françaises (Paris, Marseille, Lyon, Bordeaux, Toulouse, Lille), avec leurs monuments modélisés en code. Personnages fictifs.

On choisit son camp au début : **manifestant** ou **CRS**. La partie commence dans le calme,
une jauge de tension monte avec le temps et les actions de chacun, puis ça part en cacahuète.

## Lancer le jeu

```bash
npm install
npm run dev          # http://localhost:5173
```

Autres commandes :

```bash
npm run build        # build classique dans dist/
npm run build:single # un seul fichier HTML autonome dans dist-single/index.html
npm run preview      # sert le build
```

Le fichier `dist-single/index.html` s'ouvre directement dans Chrome, Edge ou Firefox, sans serveur.

## Publier sur GitHub Pages

Le site est servi depuis la branche `gh-pages`, qui ne contient que le jeu compilé en un seul fichier (`index.html`) et un fichier `.nojekyll`.
Réglage, une seule fois : **Settings › Pages › Source : Deploy from a branch**, branche `gh-pages`, dossier `/`.

Pour mettre le jeu à jour :

```bash
npm run build:single
git switch gh-pages
cp dist-single/index.html index.html
git commit -am "Mise à jour du jeu" && git push
git switch main
```

Le jeu est en ligne à `https://<compte>.github.io/<dépôt>/` environ une minute après le push.

Le build utilise des chemins relatifs (`base: './'` dans `vite.config.ts`) : aucun réglage à changer selon le nom du dépôt.
Le site est servi en HTTPS, ce qui permet aussi le plein écran et le partage natif sur téléphone.
Pour jouer à plusieurs, il suffit d'envoyer l'adresse du site (ou le lien « Partager » du salon, qui contient le code).

## Multijoueur (2 à 8 joueurs)

Menu principal : choisir son pseudo et son camp, puis :

- **Créer une partie** : le jeu affiche un code de 5 caractères (boutons « Copier » et « Partager » ; ouvrir le lien partagé fait entrer directement dans le salon).
- **Rejoindre une partie** : saisir le code reçu.

Si l'hôte quitte le navigateur un instant (pour envoyer le code par message, par exemple), le jeu se réinscrit tout seul auprès du serveur de mise en relation à son retour ; côté amis, « Rejoindre » réessaie quatre fois avant d'abandonner.

Quand deux réseaux empêchent la connexion directe entre appareils (Wi-Fi d'école ou de fac, 4G, box, IPv6/NAT64…), le jeu bascule tout seul sur un relais : les messages passent par le serveur de mise en relation PeerJS lui-même, la seule connexion que ces réseaux filtrés laissent passer. `?direct=0` force le passage par le relais pour le tester.

**Chat vocal** : dans le salon, « Activer le micro » demande l'accès au micro (micro ouvert ou coupé d'un clic). En partie, le micro démarre coupé : un appui sur **B** l'ouvre, un autre le coupe (sur téléphone : pastille « Micro », même principe). Les voix baissent avec la distance (plus rien au-delà de 60 m) ; celles de son propre camp restent audibles à 40 %, comme une radio. Le nom de celui qui parle s'affiche à droite. Le réglage « Chat vocal en multijoueur » coupe tout. La voix passe en direct d'appareil à appareil (WebRTC) : sur les réseaux qui bloquent ces connexions (Wi-Fi d'école), le jeu passe par le relais mais la voix ne suit pas ; le salon l'indique (« bloqué par le réseau ») et la partie se joue normalement, sans la voix.

Dans le salon, chacun peut changer de camp et se déclarer prêt ; l'hôte lance la partie quand tout le monde est prêt.
Une partie en cours ne s'arrête pas quand un joueur ouvre le menu pause. Un joueur qui part disparaît du jeu ;
si l'hôte part, la partie se termine pour tout le monde. En fin de partie, « Rejouer avec le groupe » (côté hôte) recrée le salon avec le même code et y ramène tous les joueurs ; les autres attendent l'hôte. Un joueur à terre ou interpellé revient en jeu après quelques secondes.

Fonctionnement : connexion directe entre navigateurs (WebRTC via PeerJS), sans serveur de jeu. L'identifiant de l'hôte
est dérivé du code, et c'est sa machine qui fait tourner le monde (PNJ, IA, projectiles, dégâts, tension, canon à eau) ;
les autres envoient leur position et leurs actions, et reçoivent 15 instantanés par seconde, lissés à l'affichage.
Le nombre de PNJ est réduit d'un tiers en multijoueur. Un seul joueur à la fois peut conduire le canon à eau.

Par défaut, la mise en relation passe par le serveur public gratuit de PeerJS (`0.peerjs.com`).

### Tester en local avec 2 onglets

```bash
npm run dev                  # puis ouvrir http://localhost:5173 dans deux onglets
```

Dans le premier onglet « Créer une partie », dans le second « Rejoindre une partie » avec le code.
Si le serveur public PeerJS est injoignable (réseau d'entreprise, hors ligne), lancer un serveur de mise en relation local :

```bash
npm run peer                 # serveur PeerJS sur le port 9000
# puis ouvrir http://localhost:5173/?peer=localhost:9000 dans les deux onglets
```

Le paramètre `?peer=hôte:port` fonctionne aussi avec la version en ligne et le fichier unique.

## Technique

- **three.js** (rendu), **TypeScript**, **Vite**
- **Rapier** (`@dimforge/rapier3d-compat`) : objets lancés, collisions, contrôleur de personnage, ragdolls à 9 os
- Aucun asset externe : textures (façades haussmanniennes, pavés, bitume…), modèles et **sons** sont générés par le code
  (Web Audio pour la foule, les chants, les sirènes deux tons, les détonations, le verre, les cris, l'hélicoptère ;
  synthèse vocale du navigateur pour les sommations au haut-parleur)
- Éclairage dynamique (soleil couchant puis nuit, lune, réverbères, incendies, gyrophares, projecteur d'hélicoptère), ombres,
  post-processing : bloom, flou de mouvement, grain, aberration chromatique, vignette, effets de blessure, larmes de lacrymo,
  visière du casque CRS
- Performances : PNJ rendus en *instancing* (une poignée de draw calls pour 150+ personnes), pool fixe de lumières,
  budget de ragdolls actifs, distance d'affichage et nombre de PNJ selon le réglage de qualité (basse / moyenne / haute)

## Arborescence

```
src/
  main.ts                 menu, réglages, pause
  net/                    multijoueur : liaison PeerJS et salon, chat vocal, actions des joueurs, synchronisation hôte → clients, avatars des joueurs
  game.ts                 boucle de jeu, objectifs, écran de fin, hélicoptère
  core/                   contexte partagé, physique (rapier), entrées clavier/souris/tactile, détection mobile, réglages, textures, utilitaires
  world/                  cartes (villes), plan de la ville, ciel jour/nuit, construction de la rue et de la place, monuments (landmarks.ts)
  meta/                   progression hors partie : sauvegarde, niveaux et gains, boutique et améliorations, défis
  destruction/            vitrines, abribus, voitures et poubelles qui brûlent, barricades, objets dynamiques
  npc/                    corps (visage, mains, chaussures, silhouettes variées, accessoires) et animations (instancing), ragdolls, PNJ, IA de la foule et des CRS
  damage/                 blessures localisées (tête, torse, bras, jambes), saignement, œil, mâchoire, boiterie
  player/                 contrôleur FPS, PV, effets à l'écran, mains en vue subjective
  weapons/                projectiles, LBD, explosions, lacrymo, objets à ramasser, équipement manifestant et CRS
  vehicles/               canon à eau (conduite + tourelle)
  tension/                jauge de tension, 3 phases, sommations
  audio/                  moteur audio synthétisé
  ui/                     écrans de progression (barre du menu, boutique, défis, gains de fin de partie), HUD, jauges de vie, mini-carte, contrôles tactiles, salon multijoueur, styles
```

## Déroulement

1. **Calme** (une quinzaine de secondes) : cortège, banderoles, chants, tambours, fumigènes. CRS en ligne. Armes inutilisables.
2. **Tension** (jauge ≥ 30) : insultes, premiers jets d'objets, 3 sommations au haut-parleur. Après la dernière, LBD et lacrymo autorisés.
3. **Chaos** (jauge ≥ 65) : charges, nuages de lacrymo poussés par le vent, incendies, barricades, canon à eau, blessés au sol,
   street medics et pompiers qui évacuent.

Objectifs : **manifestant** = percer la ligne ou tenir la place 6 secondes (possible seulement après 4 minutes de partie, quand ça part en cacahuète ; une escouade de CRS garde aussi la sortie du ponton de Marseille et de la ruelle de Lyon) ; **CRS** = interpeller 13 manifestants (8 + 5 par joueur CRS en multijoueur)

**Zone interdite** : une bande rouge peinte en travers de la rue, 10 m devant la ligne de CRS (elle recule avec la ligne). Dès qu'un manifestant joueur la franchit, à n'importe quelle phase, la police peut matraquer, menotter et tirer au LBD sans attendre les sommations, et les CRS au LBD visent d'abord l'intrus. Les lacrymos des CRS restent soumises aux sommations.

**Défense de la place** : derrière la ligne, plus un manifestant joueur s'approche de la place, plus la police est forte : coups jusqu'à 2,5 fois plus forts, jusqu'à 8 CRS à ses trousses, et plus rapides qu'un sprint sur la place, où 8 CRS de réserve montent la garde. Foncer seul ne suffit plus.

**Passerelles** : trois escaliers montent le long des façades vers une passerelle à 3 m de haut (deux côté cortège, une derrière la ligne de CRS) : on y lance par-dessus les boucliers, on y est hors de portée des matraques.

**Poussée** (dès la phase « Tension ») : un manifestant joueur collé à la ligne de CRS (moins de 6 m) la pousse, aidé par le cortège derrière lui ; les CRS debout et les joueurs CRS proches la retiennent. Les fusées et mortiers qui explosent sur la ligne ajoutent de la poussée, une charge en retire. Jauge pleine : **percée**, la ligne recule de 17 m. Au bout de trois percées, elle cède et les manifestants gagnent.
ou tenir la place 10 minutes (si 12 manifestants l'envahissent, c'est perdu). Le compteur est affiché en haut au centre.

- **Menottage** : un manifestant ne peut être menotté qu'à 50 % de vie ou moins (ou à terre, ou gazé). F lance 2 s de menottage :
  le CRS ne peut rien faire d'autre, le manifestant est à genoux, mains dans le dos, puis il est emmené vers les fourgons.
- **Jauges de vie** au-dessus des adversaires proches ou blessés ; côté CRS, elles passent en bleu quand le manifestant est menottable.
- **Canon à eau** : réservoir de 12 s de jet ; une fois vide, 1 minute de remplissage pendant laquelle il ne tire plus.
- **Données de jeu** : en haut au centre, vos coups au but, le nombre de personnes touchées et les tirs à la tête ;
  « ×N touchés » s'affiche près du viseur quand un tir touche plusieurs personnes. En bas à gauche : vos PV.
- **Vue à la 3e personne** : touche P (bouton « Vue » sur mobile, ou case dans les réglages).

Écran de fin avec les statistiques (blessés, interpellations, personnes touchées, tirs, vitrines, véhicules brûlés, dégâts estimés…).

## Progression

Tout est sauvegardé dans le navigateur (`localStorage`, clé `manif-progress-v1`) ; « Réinitialiser la progression » dans les Réglages remet tout à zéro.

- **Pavés d'or** (la monnaie, affichée en haut du menu) : gagnés en fin de partie (participation, victoire, éliminations, coups au but, interpellations, survie), avec les défis et à chaque niveau.
- **Niveaux et XP** : barre dans le menu et en fin de partie. Chaque niveau rapporte des Pavés d'or ; certains débloquent des skins ou des cartes (Lyon au niveau 3, Bordeaux au 5, Toulouse au 7, Lille au 10).
- **Boutique** : personnages complets pour les deux camps (18 parodies de héros et méchants de jeux et de films, de Spider-Manif à Dark Gazor, achetés une fois et portés dans les deux camps ; ils remplacent les autres vêtements), tenues, têtes (casques, mais aussi haut-de-forme, sombrero, couronne, perruque afro, bicorne…), visage (lunettes, moustache, nez de clown), dos (cape, ailes d'ange, bouée canard) et skins d'armes séparés pour chaque camp (visibles par les autres joueurs en ligne), et 5 améliorations permanentes à 5 paliers, au prix croissant (munitions de départ, chargeurs, vie max, rechargement, résistance). Dans la foule, quelques manifestants (environ 8 %) viennent aussi déguisés.
- **En ligne** : les améliorations sont plafonnées au palier 2 ; l'hôte peut cocher « partie équilibrée » pour les couper.
- **Défis** : 3 quotidiens (renouvelés à minuit), 3 de la semaine (le lundi) et des succès permanents ; la récompense se récupère dans l'écran « Défis ».

## Cartes

Même histoire sur chaque carte : le cortège descend une rue vers une place tenue par la police. Choix sous le titre du menu ; en ligne, c'est l'hôte qui choisit dans le salon.

| Ville | Parcours et monuments | Débloquée |
|---|---|---|
| Paris | avenue haussmannienne qui traverse une grande place autour de la tour Eiffel : le cortège passe entre ses quatre pieds et autour d'un escalier en colimaçon qui monte au milieu du premier étage (une galerie au-dessus de la foule, avec un mortier et une fusée) ; puis l'avenue file vers la place de l'Étoile et l'Arc de Triomphe (on passe sous l'arche) ; 16h30 | d'emblée |
| Marseille | quai du Port : l'eau et les bateaux à la place des immeubles de droite ; un ponton caché le long du quai (on y descend par une passerelle, avec un recoin de munitions) mène derrière les CRS ; Vieux-Port, Notre-Dame de la Garde ; 17h30 | d'emblée |
| Lyon | rue de la République, étroite et piétonne ; des traboules traversent les immeubles de gauche vers une ruelle parallèle qui débouche sur Bellecour (sol rouge, Louis XIV à cheval), Fourvière ; 18h36 | niveau 3 |
| Bordeaux | cours du Chapeau-Rouge coupé par une rue où passe un tram toutes les 40 s (cloche et alerte avant ; il renverse ceux qui restent sur les rails), passerelles ; place de la Bourse, Trois Grâces, miroir d'eau ; de nuit, 21h | niveau 5 |
| Toulouse | rue d'Alsace-Lorraine en brique rose, arcades le long des trottoirs pour s'abriter, rue transversale ; Capitole, croix occitane au sol, Saint-Sernin ; 18h | niveau 7 |
| Lille | rue Faidherbe avec passerelles et rue transversale ; Grand'Place en marché de Noël (chalets, guirlandes, grande roue), colonne de la Déesse, beffroi ; 17h | niveau 10 |

Les monuments sont dans `src/world/landmarks.ts` : sur la place (solides, la foule les contourne), fermant la place (ils remplacent les façades du fond) ou à l'horizon (sans brouillard, pour rester visibles au-dessus des toits). Chaque carte liste les siens dans `maps.ts`.
Les largeurs de rue, hauteurs d'immeubles, couleurs (façades, toits, sol de la place), heure de départ et forme du parcours (rue transversale ou place, passerelles, quai, traboules) viennent de `src/world/maps.ts` ; `layout.ts` (`setMap`) et `city.ts` placent tout en fonction de ces largeurs.

## Commandes

Les touches utilisent la position physique : ZQSD sur AZERTY, WASD sur QWERTY.

### Manifestant
| Touche | Action |
|---|---|
| ZQSD / Maj / Espace / C | se déplacer / courir / sauter / s'accroupir |
| P | vue 1re / 3e personne |
| Clic gauche (maintenir puis relâcher) | lancer tendu (plus on maintient, plus c'est fort) |
| Clic droit (maintenir) | lancer en cloche (mortier : tir en arc) |
| Molette, 1-8 | choisir l'objet : pavé, bouteille, conserve, canette, mortier, fusée, fumigène, lacrymo à renvoyer |
| E | ramasser, dépaver (maintenir sur les tas de pavés), ramasser une grenade lacrymo pour la renvoyer |
| F | monter une barricade (poubelles, barrières, palettes à proximité) ou y mettre le feu |
| X | bouclier de fortune (panneau à trouver) |
| M / K | masque / sérum physiologique |
| H | appeler un street medic (soigne et arrête le saignement) |
| I | scander un slogan ou insulter (fait monter la tension) |
| B | ouvrir / couper le micro du chat vocal (multijoueur) |

### CRS
| Touche | Action |
|---|---|
| 1 2 3 4 | LBD 40 · grenades lacrymo · grenades de désencerclement · matraque |
| Clic gauche | tirer / lancer / frapper (la zone touchée à la matraque suit votre regard) |
| Clic droit | viser au LBD (zoom + point rouge) / lever le bouclier |
| R | recharger le LBD (un coup, puis rechargement) |
| G / T / V | ordres à la ligne : **charger** / avancer / tenir |
| F | menotter un manifestant affaibli (50 % de vie ou moins, à terre ou gazé) : 2 s pendant lesquelles vous ne pouvez rien faire d'autre |
| E | monter dans le canon à eau / en descendre (ZQSD conduire, souris tourelle, clic gauche arroser) |
| M / H | masque à gaz / trousse de secours |
| P | vue 1re / 3e personne |
| B | ouvrir / couper le micro du chat vocal (multijoueur) |

### Mobile (Android / iOS, en paysage)
Le jeu détecte automatiquement un écran tactile et affiche les contrôles virtuels ; le clavier et la souris restent actifs sur PC.

| Geste | Action |
|---|---|
| Pouce gauche, n'importe où sur la moitié gauche | joystick (le pousser jusqu'au bord = courir) |
| Glisser sur la moitié droite | regarder / viser (on peut aussi glisser depuis FEU et Cloche) |
| Viser (CRS) | un appui pour épauler le LBD (ou lever le bouclier), un autre pour arrêter ; changer d'arme l'arrête aussi |
| FEU | tirer / lancer (maintenir pour charger un lancer) / arroser au canon à eau |
| Boutons autour de FEU | Cloche ou Viser, ramasser, saut, accroupi (bascule), objet ou arme suivant, barricade/feu, recharger, CHARGE, canon à eau, menotter |
| Pastilles en haut | pause, masque, medic, slogan, sérum, panneau / avancer, tenir, soins |
| Toucher une case de l'inventaire | choisir cet objet |

Le jeu passe en plein écran au lancement (Android ; sur iOS, « Sur l'écran d'accueil » donne le plein écran). En portrait, un message demande de tourner le téléphone.

## Réglages

Menu principal > Réglages : sensibilité, volume, champ de vision, qualité, **sang on/off**, inversion de l'axe vertical, vue à la 3e personne.
Sur un portable modeste, choisir « Basse » (pas d'ombres ni de bloom, moins de PNJ).
Sur téléphone, la qualité « Mobile » est choisie d'office : 45 manifestants, ombres 512 px, pas de bloom ni d'anticrénelage, moins de lumières et de particules.
Quelle que soit la qualité, la résolution s'adapte toute seule : elle baisse (jusqu'à 50 %) sous 45 i/s et remonte au-dessus de 57 i/s.
