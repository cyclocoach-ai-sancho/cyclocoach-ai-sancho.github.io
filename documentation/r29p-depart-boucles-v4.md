# R29P — Départ et retour au même sommet cartographique

NON-ACTIVE, extension indépendante de R29O. Aucun changement de la politique
d'admission des routes, du générateur antérieur, du coach ou de la navigation.

- Départ : identifiant explicite d'un sommet appartenant au graphe candidat
  vérifié. Si une position est fournie, une fonction séparée indique les
  sommets connectés dans un rayon configurable (100 m et huit résultats par
  défaut). Ce sont des suggestions géométriques, pas un rattachement GPS :
  la proximité, même exacte, ne prouve ni le bon niveau d'une route, ni
  l'accès réel, ni une traversée autorisée. Pas de segment fictif entre
  position et sommet. La transmission du sommet choisi à la recherche
  reste distincte de la qualification de la position réelle.
- Départ sur une boucle : retour au même sommet, sans branche ajoutée.
- Départ dans une branche sans cycle : identifier le trajet physique unique
  vers le noyau de degré >= 2 par élagage des feuilles du graphe non ambigu.
  Ce trajet peut être partagé à l'aller et au retour uniquement si les deux
  orientations exactes existent et toutes les transitions sont admissibles.
  L'unicité ne concerne que le graphe candidat, non la voirie réelle.
  Si l'identité d'une voie sur ce trajet est ambiguë, si aucune boucle
  admissible ne ferme le parcours, ou si le retour est impossible, ne pas
  fabriquer de raccordement. Le noyau de degré 2 peut contenir des ponts ;
  appartenir au noyau ne garantit pas un cycle passant par le sommet.
- Déduire l'aller-retour d'accès de la plage de distance recherchée pour la
  boucle proprement dite. Vérifier le total, les deux jonctions d'accès et
  toutes les transitions de l'itinéraire orienté. Aucun demi-tour immédiat.
  L'arrivée est une fin de trajet, pas l'obligation de négocier un virage
  pour repartir immédiatement. La fermeture de la boucle seule reste
  contrôlée comme en R29O (conservatrice, peut omettre des cas possibles).
- Diversité calculée sur la boucle seule pour ne pas pénaliser une portion
  d'accès commune et indispensable. Préférence de routes de R29O conservée
  par le classement heuristique des boucles d'une même origine.
  Les kilomètres locaux, principaux et sans attribut de surface sont
  recalculés sur le parcours entier, accès compris. Dénivelé null.
- Recherche non exhaustive, budgets logiques séparés (accès et boucle),
  pas de plafond global de distance ; aucun résultat inventé à épuisement.
  Ce ne sont ni des limites de RAM, ni des garanties de durée. Le choix
  d'un rayon, d'un nombre de suggestions et de budgets par défaut est un
  réglage de diagnostic provisoire, pas une règle d'acceptation GPS.

Contrôles synthétiques : départ sur cycle, impasse avec accès imposé, deux
variantes malgré un accès commun long, distance totale, restriction à
l'entrée et à la sortie, orientation inverse, voie exclue, sens unique,
ambiguïté, arbre sans cycle, absence de point proche, interruption et budgets.
Banc privé : reconstruction des 16 paquets authentifiés, sélection
déterministe de sommets de carte (un sur cycle et des extrémités d'accès),
relecture indépendante de toutes les arêtes, transitions, longueur, métriques
de classes, trajet d'accès, diversité et absence de répétition sur la boucle.
Ce ne sont pas des positions GPS enregistrées ni les domiciles du cycliste.
Cartes, coordonnées, identifiants et résultats privés non publiés.

Le rattachement GPS, le choix du lieu exact, les tronçons accessibles hors
graphe, l'altimétrie, les cartes France entière et l'essai sur téléphone
restent à qualifier. D68 et D69 inchangés ; aucune activation.
