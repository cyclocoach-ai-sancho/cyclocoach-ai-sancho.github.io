# R38P — départ déclaré, liaison V4 sur parcours candidat (NON-ACTIVE)

23 décembre 2026 : le cycliste a précisé sa rue de départ pour le test du
25 décembre. La localisation exacte reste privée (message cycliste,
mémoire de projet et fichiers de travail privés); pas de numéro
d'habitation supposé, aucune coordonnée, nom de voie, GPX, identifiant
géographique ou empreinte déductible de la trace publiée ici.
Le lieu est une exigence de préparation; le départ physique exact devra
être corroboré par le GPS du téléphone à l'arrêt, sans imposer un détour.

## Recherche ciblée sur la carte déjà conservée
Réemploi des sept paquets private R38L, sans téléchargement d'une nouvelle
source, sans relabelliser une carte ou contourner une restriction. La voie
déclarée est trouvée dans deux fenêtres parmi sept, une identité OSM
unique sur l'union; trois sommets sur cette voie ont une liaison sortante
admissible vers une autre voie. Les deux petites boucles R38L qui avaient
permis le rejeu strict ne partaient PAS de cette rue : ne pas les présenter
comme le parcours choisi.

`supplement/r38p-departure-study.mjs` prend le nom de voie comme argument
privé, réutilise le générateur de boucles enracinées V4, avec plage d'étude
6–15 km, cible 10 km. Six candidats calculés à partir des 3 sommets (2 par
sommet). Critère de choix technique pour étude : réduire la longueur
d'axes principaux, puis proximité de 10 km. Ce n'est pas une durée
d'entraînement exigée, ni une recommandation de parcours final.
- Candidat retenu pour étude : **8,501 km**, 0,414 km d'axes principaux
  selon V4, 5,324 km de voies préférées/locales, 4,915 km de revêtement non
  explicitement renseigné sur voies ordinaires admises selon les règles
  existantes. Ces catégories peuvent se recouper; ne pas les additionner.
- 416 points, 415 arêtes, 414 transitions liées à la trace; même sommet
  de rue au départ et retour, aucune présomption de position exacte.
- Enveloppe complète autour du parcours, marge géographique de 0,002°
  en latitude et 0,003° en longitude (~200 m), entièrement couverte par
  les rectangles conservés. Reconstruction de 559 145 octets, sélection
  des ways complets et de toutes leurs relations incidentes, sans
  filtrage sélectif des restrictions. Liaison exacte R32Q :
  V4-TRACE-BOUND-CANDIDATE. 17 restrictions, 11 compilées, 6 non résolues
  (4 adjacences non uniques/manquantes, 1 forme incompatible,
  1 complexe/non supportée). R38H refuse : RESTRICTIONS-UNRESOLVED.
  Le refus est conservé. Aucune instruction terrain n'est autorisée.
- Aucun avis sur signalisation réelle, état de chaussée ou fermeture
  routière. Aucune qualification de pente et aucune consigne sportive.

Le GPX candidat et le paquet d'étude exact ont été conservés **en privé**
(`r38p-departure-private` dans le workspace), sans livraison au cycliste
ni publication. Reproduction à partir du PBF et des fichiers R38L déjà
conservés. Suite : diagnostiquer les six restrictions et préparer la
relecture des GPS réels, vérifier le scénario avec le départ de rue,
réception Android du banc exact. Si la porte de guidage reste fermée,
le parcours sert à l'observation du GPS/affichage/capteurs/son, sans
annoncer de guidage fonctionnel. Pas de nouvelle manipulation exigée
maintenant. D63/D68/D69/D74/D75/D77 inchangées.
