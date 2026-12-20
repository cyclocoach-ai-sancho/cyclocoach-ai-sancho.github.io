# R31B — diagnostic des absences de candidats, non actif

R29E mesure les candidats de la source brute avant filtrage. R31B reproduit exactement l'extraction sélectionnée, les effectifs et longueurs des catégories strictes et la ventilation par emprise des 16 paquets. Les observations et fichiers d'entrée privés restent locaux. Le rapport agrégé est distinct de la preuve R31A sur les graphes filtrés.

Pour chaque absence stricte à 8 m, deux diagnostics indépendants sont ajoutés :
- situation dans ou hors des rectangles pilotes et dans ou hors de l'enveloppe rectangulaire des lignes extraites (celle-ci n'est pas le polygone réel de couverture du PBF) ;
- segment proche orienté à 45° au plus, ou non orienté, à 8–16 m ou 16–30 m, ou aucune ligne à 30 m.

Ces catégories sont mutuellement exclusives sur chaque axe et leur croisement est agrégé. Une proximité élargie est un indice diagnostique, non une correction GPS, ni une preuve de bruit GPS, ni une autorisation de routage. Une absence dans la source sélectionnée ne prouve pas une absence dans la base mondiale ni une exclusion pour surface ou classe. Une ventilation des motifs de filtre V3 sur les chaînes source uniques est produite séparément. La géométrie ou les causes physiques indéterminées restent indéterminées.

Aucune modification de seuil strict, de filtre cartographique, de source personnelle, de navigation ou de coach. D68 et D69 inchangées. Exécuter le CLI supplémentaire uniquement dans l'environnement privé ; aucun fichier de trajet, date, identifiant d'activité, coordonnées ou résultat individuel ne doit être publié.
