# R35F — délai de reconnaissance des pentes (étude non active)

23 décembre 2026. Aucune modification R31F, R33A/K, R34A/B/C/I/J, D63 ou
D72. Aucun seuil d'exploitation homologué, aucune mesure physique, aucun
envoi au compteur, aucune nouvelle manipulation ou activation.

Le contrat R35B mesure le délai de livraison de la donnée. R35F mesure
séparément la distance et la durée entre un changement de classe sur une
référence indépendante fictive et la confirmation de cette nouvelle classe.
La grille est déclarée avant les valeurs candidates : cellules contiguës
de 20 m maximum, horaires croissants, référence signée avec intervalle
d'incertitude. Une classe traversée par l'intervalle est inconnue ; le
plat exact et les deux quasi-plats demeurent distincts. La politique D72
existante est importée, et non redéfinie. L'échantillon consommé en fin
de cellule représente une opportunité de contrôle, pas une preuve de
validité continue de tout son intérieur.

Fraîcheur strictement inférieure à 2 s, incluant l'incertitude d'horloge.
Une confirmation pilote demande 40 m de contrôles corrects consécutifs,
horodatages originaux distincts après la transition, sans trou ni
conflit. Une classe de référence indéterminée coupe la recherche de
transition ; un changement après une zone inconnue n'est pas compté
comme transition connue. Les seuils 20/40 m et la séparation rampe courte
(<100 m) sont exploratoires issus de la problématique R33 ; aucun choix
définitif de confirmation pour le Dura.

Mesures : couverture de référence sur la distance totale, couverture
fraîche et correcte sur distance totale et éligible, exactitude
conditionnelle sur observations fraîches, absences, invalidités, erreurs,
p95 et max d'âge sur opportunités éligibles, distance et durée de
confirmation, cas censurés dont rampes courtes. La médiane/max des seules
transitions confirmées ne masque pas les censures et ne peut pas être
présentée comme délai global. Pas de passage d'une zone inconnue à une
classe artificielle à 0 %.

Exemple fabriqué : notifications de 100 ms d'âge mais changement confirmé
100 m après le début de la montée ; une courte rampe entièrement ratée
reste censurée, pas un succès de délai nul. Même résultats parfaits ne
qualifient pas de pente. Le protocole indépendant R31F (24 sites, 144
lectures à l'arrêt, 40/100 m, etc.), terrain réel, couverture, précision,
cohérence des consommateurs et garde-fous du coach restent nécessaires.
Les 18 tests unitaires locaux sont réussis. CI globale à vérifier.
