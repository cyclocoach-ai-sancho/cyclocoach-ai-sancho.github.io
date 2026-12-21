# R32G — Revêtement non renseigné et boucles longues

NON-ACTIVE. Aucun guidage, aucune garantie de praticabilité, aucune donnée personnelle publiée.

## Protocole reproductible

- Source locale reconstruite et vérifiée contre R31A (58 835 arêtes orientées V4, 16 paquets pilotes). Pas de mise à jour des tags ni d'élargissement fictif des zones.
- Quatre bandes disjointes 50–<75, 75–<100, 100–<125, 125–150 km ; cible au milieu de chaque bande. Recherche originale à deux passes (dur déclaré / admissible), travail borné à 12 millions par passe, au plus 20 candidats par bande retenus dans le pool.
- Recherche complémentaire 100–150 km, cible 125 km, cinq racines cartographiques au plus (percentiles de latitude 10/90/50 et longitude 10/90 des carrefours du composant principal non orienté), 12 millions d'unités de travail par racine, au plus 20 candidats par racine. Racines fictives, pas le départ du cycliste. Pas de tracé, d'identifiants de routes ni de coordonnées dans le rapport agrégé.
- Déduplication des boucles physiques simples par ensemble d'arêtes, sens/rotation non comptés deux fois. Plafonds 0/10/25/50/100 % appliqués au même pool par bande ; tous les candidats sont recontrôlés par le validateur R31E. Compteurs d'éligibilité distincts du plafond d'affichage (20) ; pas d'énumération exhaustive.
- Diagnostic structurel : blocs biconnexes du graphe non orienté après suppression des liens physiques ambigus. Toute boucle simple est dans un bloc ; la somme de longueurs uniques du bloc est un majorant optimiste. Au plafond 0 %, seuls les segments dont la surface est renseignée restent dans le diagnostic. Ce majorant ne tient pas compte des sens ou des restrictions de transition et ne garantit aucune boucle. Il ne concerne pas les itinéraires à branches aller-retour, ni les futures zones cartographiques.
- Le rapport privé produit par `supplement/r32g-private-long-surface.mjs` est sauvegardé hors scratch avec manifeste SHA ; les sources brutes et les rapports individuels ne sont pas publiés. Le banc CI utilise des données fictives uniquement et vérifie le calcul, le seuil et la visibilité mobile.

## Avertissement de revêtement

Un avertissement visible apparaît au-delà du seuil indicatif de 25 % non renseignés. Le seuil d'avertissement est indépendant du plafond personnel. Il ne modifie pas la qualification du parcours, ne prouve pas une surface impropre et ne remplace jamais les exclusions physiques ou personnelles. Le seuil indicatif est une proposition de conception réversible, sans prétention de validation terrain. Le plafond initial de 100 % et les réglages existants restent inchangés jusqu'à décision du cycliste après lecture des résultats. Aucune augmentation automatique du plafond si une recherche échoue. La surface déclarée dure n'est pas une garantie du revêtement actuel.

## Interprétation et suite

La recherche libre et la recherche avec racines sont distinguées ; l'absence de candidat dans un pool ne prouve pas l'absence de parcours en dehors de celui-ci. La couverture géographique, le graphe pilote et la méthode de recherche doivent rester explicites. Le calcul de distance et de plafond ne constitue pas de navigation opérationnelle ; aucun retrait de fonction ou livraison intermédiaire.
