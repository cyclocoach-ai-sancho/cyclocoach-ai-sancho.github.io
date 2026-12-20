# R29R — Recherche ciblée de boucles autour d'un départ

NON-ACTIVE. Extension de la recherche R29O/R29P sans modification de
l'admissibilité des voies, de la qualité des données cartographiques, des
règles du coach ou de la navigation. La méthode antérieure reste disponible
(rootWaypoints=false). La recherche depuis un départ R29P dispose par
défaut de la recherche complémentaire si la première produit moins de
trois candidats qualifiés (ou moins que le nombre demandé s'il est inférieur).

## Recherche complémentaire

- Ne pas déplacer le départ. Sélectionner des jonctions du même composant
  physique dans plusieurs secteurs géographiques et à différents rayons
  relatifs à la distance cible (heuristiques provisoires, pas des critères
  de sécurité ni un choix sportif).
- Recherche orientée vers des points de passage : coût de longueur pondéré
  par la préférence routière V4. L'état comprend l'arête exacte d'arrivée,
  pour ne pas effacer une restriction à un virage. Garder jusqu'à deux
  arrivées qualifiées par point. La longueur physique reste distincte du
  coût de recherche.
- Chercher un retour depuis le point de passage en excluant les sommets de
  l'aller (sauf le départ), sans demi-tour immédiat, en conservant l'arête
  d'arrivée et en contrôlant la transition de fermeture avec la première
  arête. Aucun aller-retour artificiel. Une branche d'accès indispensable
  éventuellement traitée par R29P reste une fonction indépendante.
- Requalifier chaque cycle complet avec la fonction R29O existante :
  sens, continuité, transitions, fermeture, unicité des sommets, distance
  dans la fenêtre demandée, préférence et diversité. Le classement final
  et la diversité restent ceux de R29O/R29P. Aucun changement de seuils
  sportifs, aucun dénivelé inventé.
- Budget partagé avec la recherche d'origine, bornes de travail logiques
  et non kilométriques. Les résultats restent heuristiques : le filtrage
  des secteurs, la limite d'arrivées et le retour choisi peuvent omettre
  des boucles possibles. Un résultat vide ou un épuisement du budget ne
  prouvent pas l'impossibilité du parcours. Les temps d'exécution peuvent
  augmenter ; pas de garantie de durée, de RAM ou d'autonomie sur Android.

## Vérification

Jeu synthétique reproductible : grille où la recherche d'origine ne
trouve aucune boucle dans une fenêtre étroite de 12 km, la recherche
complémentaire en trouve ; départ exact, transitions y compris fermeture
interdite, sens unique contradictoire, budget/interruption et disponibilité
de l'ancienne méthode vérifiés.

Banc privé : reproduire les mêmes neuf sélections de sommets à partir des
départs historiques R29Q et la même plage 15–35 km (cible 25 km), sur les
mêmes 16 paquets manifestés. Comparer les résultats à la référence R29Q,
vérifier indépendamment chaque trajet (arêtes, transitions et fermeture,
longueur, répétition de sommet, diversité par paire). Les sélections
sont des hypothèses cartographiques, non des fixes GPS qualifiés ; les
temps et précisions des fixes sont synthétiques pour la partie intégration.
Plusieurs départs peuvent produire le même circuit décalé, ne pas compter
les résultats comme autant de circuits géographiques distincts. Les cartes,
coordonnées, identifiants des voies et résultats privés ne sont pas publiés.
Le départ au milieu d'un segment, la qualification GPS sur le téléphone,
les cartes France entière, le dénivelé et la navigation réelle restent
ouverts. D68/D69 maintenus, aucune activation.
