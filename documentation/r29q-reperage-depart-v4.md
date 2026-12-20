# R29Q — Repérage préparatoire d'un départ depuis une position

NON-ACTIVE. Utiliser uniquement les paquets V4 vérifiés, reconstruire le
graphe et récupérer la source brute sur demande explicite (pas de changement
du retour par défaut de rebuildV4FromPacks). Index local des segments de
toutes les voies source disponibles, y compris les segments refusés par
la politique d'admissibilité. Aucun transfert des positions GPS ou FIT.

## Contrat

- Projection Lambert-93 pour la France métropolitaine (hors domaine :
  indication explicite). Contrôle que l'enveloppe prudente de recherche est
  couverte par l'union des rectangles disponibles. Ce n'est pas une
  garantie de complétude, d'identification ou d'accès au réseau.
- Examiner tous les segments source dans le rayon de recherche. Si un
  segment admis est proche d'un segment refusé, ne pas sélectionner
  automatiquement la route admise. Plusieurs axes distincts sont ambigus,
  sauf hypothèse de jonction sur un sommet exact partagé par tous les
  segments proches admis. Une répétition d'identité source reste ambiguë.
  Distinguer absence de carte, absence d'axe, axe(s) non admissible(s),
  proximité ambiguë, axe unique candidat et hypothèse de jonction.
- Pour un axe candidat, indiquer les deux sommets réels et la longueur sur
  cet axe jusqu'à chacun, plus l'écart géométrique de la position. Pour une
  jonction, indiquer le sommet commun et l'écart géométrique. Aucun point
  virtuel, aucun segment de liaison hors réseau, aucun rattachement GPS
  automatique, même à zéro mètre.
- Mode étude : rayon fixe paramétrable (12 m par défaut, au plus 50 m).
  Mode fix : exiger une heure de référence fournie par l'appelant, un fix
  non futur de 10 s au plus et une précision horizontale fournie, positive,
  au plus 25 m. Rayon d'étude du fix = max(8 m, précision + 3 m), borné à
  50 m. Ces seuils sont des réglages provisoires de diagnostic, non une
  preuve probabiliste de la position et non une qualification A27-07.
- Après choix explicite d'un sommet suggéré, recalculer la suggestion à
  partir du fix fourni et déclencher la recherche R29P depuis ce sommet
  uniquement. La distance avant d'y parvenir reste distincte ; l'utilisateur
  peut être éloigné du sommet choisi, notamment au milieu d'un long segment.
  Aucun raccordement à la position réelle n'est déclaré. Un choix absent des
  suggestions courantes est refusé. Un résultat vide ne signifie pas
  qu'aucune boucle possible n'existe (heuristique non exhaustive).
- Limite de taille logique de l'index, pas un plafond de distance de parcours,
  pas une mesure de RAM ni d'autonomie, interruption explicite.

## Vérification

Tests synthétiques : projection sur un axe, deux orientations présentées,
jonction exacte, routes parallèles admises/refusées, croisement sans sommet
commun, sélection du départ, fix trop ancien/futur/imprécis, couverture
insuffisante, absence d'axe, intégrité des paquets et limite d'index.

Banc privé : partir des premières positions de sorties historiques déjà
qualifiées et dédupliquées, à rayon fixe de 12 m. Distinguer les résultats
sans supposer que le FIT indique la précision de la position. Pour certains
sommets suggérés situés à 50 m au plus, essayer une sélection explicite et le
calcul de boucles à 15–35 km avec heure et précision fictives pour exercer
l'interface ; contrôler tout résultat positif et conserver les résultats
vides. Les statistiques personnelles, identifiants, coordonnées et cartes
restent privés. Les calculs ne valident ni la navigation ni l'accès réel au
point de départ. La recherche de boucles au voisinage des départs
historiques, le départ en milieu de segment, le rattachement au GPS courant,
l'altimétrie et les tests terrain restent à qualifier. D68/D69 maintenus.
