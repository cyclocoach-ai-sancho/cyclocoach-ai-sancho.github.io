# R29O — Boucles candidates V4, qualification statique indépendante

Statut : NON-ACTIVE. Aucun remplacement du générateur antérieur, aucune
autorisation de routage réel, de navigation, de coach ou d'activation.

## Contrat

- Utiliser le graphe candidat V4 issu des paquets vérifiés R29N, sans
  réadmettre les voies refusées ni modifier la politique R29M.
- Chercher des cycles simples fermés dans la plage demandée, sans répétition
  de sommet, demi-tour immédiat ou branche d'aller-retour artificielle.
  Vérifier la continuité orientée et les transitions, fermeture comprise.
  Contrôler les deux sens indépendamment ; retenir au moins un sens admissible.
- Écarter les liens physiques ambigus (plusieurs identités OSM pour la même
  paire de sommets) dans ce générateur, plutôt que deviner l'identité.
- Privilégier les pistes cyclables admissibles et petites routes, sans exclure
  les routes principales déjà admissibles. Les coefficients internes de
  recherche (65 % écart relatif à la distance cible, 35 % coût de préférence
  routière pondéré par longueur) sont des choix heuristiques provisoires,
  non un score sportif, de sécurité ou de conformité terrain.
- Sélectionner des variantes ayant au plus 70 % de longueur commune rapportée
  à la plus courte des deux, par défaut. Ne pas inventer une troisième variante
  si seulement deux sont disponibles.
- Un sommet de départ du graphe peut être imposé ; le départ GPS réel et son
  rattachement ne sont pas qualifiés. Aucun départ fourni : investigation
  indépendante de la position réelle du cycliste.
- Pas de plafond kilométrique global. La fenêtre de recherche est paramétrée
  par l'appelant. Le moteur ne borne ni la distance d'un futur parcours
  importé, ni la capacité de stockage des cartes.

## Méthode et limites

Élagage des branches sans cycle, composantes connexes, cycles fondamentaux
construits à partir de plusieurs arbres couvrants (parcours en largeur,
en pile et en profondeur effective dans deux ordres). C'est une heuristique
non exhaustive : zéro résultat ne prouve pas l'absence de boucle possible.
Les budgets de travail logique et de candidats bornent la recherche, pas
la mémoire totale, le temps réel ou toutes les opérations de classement.
En cas de budget atteint, seuls les candidats déjà vérifiés sont retournés
avec un indicateur de limite ; une interruption annule le résultat.
La voie de raccordement d'un départ en impasse n'est pas encore traitée ;
aucun faux aller-retour n'est créé. La distance est la somme des longueurs
géodésiques des segments, pas une mesure roulée. Les métriques de dénivelé
restent inconnues faute d'altitude qualifiée (null). L'admission des routes
ordinaires sans attribut de surface ne certifie pas leur revêtement ; leur
longueur est explicitement distinguée. La base cartographique ne garantit
ni exhaustivité ni conditions actuelles de circulation.

## Contrôles

Tests synthétiques : cycles et fermeture, préférence routière, sens
interdit, restrictions de virage, surface refusée, liens ambigus, impasse,
budget/interruption, boucle synthétique au-delà de 1 000 km sans plafond
global. Le banc privé reconstruit les paquets manifestés et contrôle
indépendamment les arêtes, transitions (dont fermeture), longueurs et
absence de répétition pour plusieurs fenêtres de distance. Les cartes,
coordonnées, identifiants de voies et résultats privés ne sont pas publiés.
Le banc ne constitue pas un essai sur route, une preuve sur téléphone,
une qualification de parcours d'entraînement ou une autorisation de
navigation. Les tests précédents restent maintenus (D68) ; aucune
livraison intermédiaire au cycliste (D69).
