# R29T — Présentation d'une boucle candidate et recouvrement historique

NON-ACTIVE. Extension indépendante de R29O à R29S. Ne pas modifier le
profil d'admissibilité, les contraintes de navigation ou les fonctions
d'analyse existantes. Aucune publication de FIT, cartes ou positions.

## Historique local

- Reconstruire la source et le graphe depuis les paquets V4 vérifiés.
  Indexer les segments de la source complète disponible (voies exclues
  comprises) et réutiliser le protocole de correspondance R29E :
  paires GPS temporellement et spatialement qualifiées, échantillons
  courts, orientation, tolérance géométrique et absence d'ambiguïté
  source. Retenir uniquement les intervalles identifiés sur un segment
  précis dont l'identité physique figure dans le graphe V4. Exiger une
  enveloppe cartographique annoncée autour de l'échantillon ; la
  proximité géométrique reste une hypothèse, non une identité prouvée.
- Une sortie routière identifiée et dédupliquée seulement. Les sorties HT
  n'apprennent pas les routes. Limite de travail par sortie paramétrable,
  sans plafond kilométrique global. Ne pas enregistrer un historique
  partiellement traité à l'interruption ou au dépassement de budget.
- Fusionner les intervalles de chaque segment pour chaque sortie, puis
  toutes sorties confondues, sans compter plusieurs fois le même passage.
  Le sens inverse contribue à la familiarité de la même route physique ;
  cela ne justifie jamais de franchir aujourd'hui un sens interdit.
  L'historique ne permet pas de déduire le revêtement, la sécurité, l'accès,
  ni de modifier les exclusions.

## Parcours comparés

- Recontrôler l'identité des arêtes du graphe, les transitions, la fermeture,
  la simplicité de la boucle, les accès miroirs éventuels, la distance et
  la liaison exacte au point projeté R29S. Pour un départ virtuel,
  reconstruire la subdivision et intersecter les fractions d'origine
  sans double comptage. Le tracé candidat contient les positions du
  parcours, la distance cumulative et l'altitude inconnue (null).
  Aucun dénivelé, pente ou temps d'entraînement inventé.
- Calculer la longueur du trajet ayant au moins un passage historique
  identifié, celle sans passage identifié, et le maximum du recouvrement
  avec une sortie historique individuelle. Exprimer les parts par rapport
  à la longueur totale du candidat. Une portion d'accès empruntée deux
  fois compte deux fois dans la distance et son recouvrement, comme dans
  le parcours ; pas comme deux routes différentes.
- Ces résultats sont des recouvrements géométriques diagnostiques, pas
  des preuves d'identité absolue. La partie sans passage identifié n'est
  jamais un kilométrage de nouveauté certifié : historique partiel, zones
  absentes, correspondances ambiguës, erreurs GPS et lacunes possibles.
- Proposer un ordre consultatif des candidats déjà qualifiés en privilégiant
  le moins de recouvrement identifié avec une sortie (éviter la répétition
  d'un même circuit), puis le moins de recouvrement cumulé, puis la proximité
  de la distance cible. C'est un choix provisoire de présentation ;
  aucune sélection automatique ni arbitrage sportif. Si aucun passage
  qualifié n'existe dans l'historique, conserver l'ordre d'origine sans
  prétendre classer par nouveauté. La diversité entre candidats R29O/R29P,
  les préférences routières et les contraintes de génération restent
  indépendantes.
- La bibliothèque des parcours proposés/retenus mais non roulés n'est pas
  encore intégrée dans ce banc. Elle restera distincte des observations FIT.
  Les entrées représentent de la mémoire locale de calcul, pas une
  mesure RAM, un catalogue persisté ou une garantie de performance mobile.

## Validation

Tests synthétiques : union de fractions partielles, passage inversé,
doublon, sortie indoor, absence d'historique, répétition d'un circuit,
ambiguïté d'un axe parallèle exclu, atomicité d'une sortie limitée ou
interrompue, subdivision et incohérence de projection/distance.
Banc privé sur les 118 sorties routières qualifiées/dédupliquées disponibles
R29E et les 16 paquets manifestés. Comparer les candidats de trois plages
de distance et de départ projeté ; vérifier la monotonie du recouvrement
cumulé quand l'historique s'enrichit, les sommes, l'ordre consultatif
et la géométrie fermée réévaluée. La base personnelle et les métriques
détaillées restent privées. Le FIT ne constitue pas un essai du coach ou
de la navigation en direct. D68/D69 maintenus.
