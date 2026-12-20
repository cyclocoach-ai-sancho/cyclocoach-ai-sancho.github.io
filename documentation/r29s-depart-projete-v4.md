# R29S — Départ candidat au milieu d'un segment routier

NON-ACTIVE. Extension R29Q/R29R, sans migration, suppression ou modification
des paquets authentifiés V4, sans remplacement du choix d'un sommet réel.

## Contrat et préconditions

- Le repérage R29Q doit produire une seule hypothèse d'axe admis, issues
  des segments bruts des paquets vérifiés (axes exclus et ambigus compris).
  Le choix explicite doit correspondre à l'identité, aux orientations
  et à la fraction de projection recalculées depuis le fix courant et
  soumis aux critères provisoires de fraîcheur et précision R29Q. Un fix
  ambigu, absent, périmé, imprécis ou une sélection modifiée sont refusés.
- Créer un sommet virtuel temporaire sur le segment exact choisi (interpolation
  sphérique d'après la fraction de la projection Lambert-93). La somme des
  deux longueurs géodésiques est contrôlée contre l'original à 1 mm près :
  c'est un contrôle numérique, pas une précision GPS ou cartographique.
  Si la projection est à 1 mm au plus d'une extrémité, utiliser le sommet
  existant et rendre explicite l'ajustement.
- Le sommet virtuel appartient uniquement à une copie de travail du graphe,
  n'est pas un identifiant OSM et ne doit pas être publié comme tel.
  Remplacer chaque orientation existante par ses deux parties, sans créer
  une orientation absente ou une nouvelle voie. Conserver l'identité de
  la voie et la qualification des arêtes. Les autres arêtes du graphe
  original ne sont pas modifiées. Décliner toute identité physique ambiguë,
  orientation incohérente, fraction invalide et nouvelle subdivision d'un
  graphe déjà subdivisé.
- Au sommet virtuel, autoriser uniquement la continuation dans la même
  orientation d'origine. En tout sommet réel, traduire les arêtes scindées
  en leurs arêtes sources pour déléguer exactement la décision de virage
  au graphe original. Interdiction de demi-tour au sommet virtuel.
  Aucun effacement de restriction à l'extrémité du segment scindé.
- Utiliser R29P/R29R depuis le sommet virtuel pour une boucle candidate.
  Le retour se termine au même point projeté ; si celui-ci est sur un accès
  sans cycle, seule la portion indispensable restant jusqu'à la boucle est
  utilisée. Les longueurs et préférences routières sont recalculées sur le
  trajet. Le dénivelé scindé reste inconnu. Les références du segment
  d'origine et la position du sommet virtuel accompagnent le résultat ;
  elles sont nécessaires à une future représentation du parcours.
- La distance réelle de la position fournie au point projeté est explicitement
  indiquée séparément. Elle n'est ni intégrée artificiellement dans un segment
  de navigation ni présentée comme une liaison autorisée. La position GPS
  réelle, la présence du cycliste sur cette chaussée, le niveau de la route,
  son accessibilité et la sécurité ne sont pas prouvés.

## Contrôles

Tests synthétiques : longueur et intégrité source, toutes transitions
adjacentes d'un petit graphe avant/après subdivision, fermeture au point
virtuel, sens unique, ambiguïté et exclusion, refus de subdivision répétée,
accès partiel en impasse, choix explicite actuel, position et distance
distinctes, sélection périmée ou changée.

Banc privé : premières positions de sorties dédupliquées R29Q, groupement
par identité physique d'axe, sélection de projections intérieures distinctes
(y compris cas éloigné du sommet réel le plus proche et sens unique si
présent). Horodatage et précision du fix fictifs pour exercer le contrat,
pas mesure GPS live. Vérification indépendante des extrémités, des longueurs,
de l'identité des deux parties de chaque arête, de leurs transitions réelles
et virtuelles, de la continuité et de la fermeture des boucles retournées.
Les coordonnées, identifiants, cartes et statistiques personnelles restent
privés. Aucune activation, aucun test sur téléphone, aucune garantie de
performance ou sécurité, France entière et altimétrie toujours à qualifier.
D68/D69 maintenus.
