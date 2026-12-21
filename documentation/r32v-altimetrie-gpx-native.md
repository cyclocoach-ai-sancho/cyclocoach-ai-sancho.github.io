# R32V — Altimétrie des GPX et des activités GPS natives

**Statut : banc technique descriptif, NON-ACTIVE.** Aucun changement de schéma
d'activité R32R ni de sauvegarde V4 R32S/R32U. Aucune modification du tracé GPX,
aucun guidage, aucune cadence cible, aucune pente de chaussée qualifiée.

## Relevé natif réel : traitement du journal, pas preuve terrain

- Lecture explicite d'une activité STOP dont journal/empreintes sont vérifiés.
  Reprise exacte du filtre de roulage accepté de R32R, contrôle de cohérence
  distance/temps. Pas de pont entre pause, mesure absente ou intervalle rejeté.
- Couvertures séparées : points avec altitude, paires de points roulés, distance
  utilisable, distance classée, stabilité indicative. Altitude manquante ou saut
  incompatible non assimilé à zéro ni au plat. Blocs contigus de 100 m environ
  (minimum 30 m pour le résidu), calcul dénivelé net/distance horizontale
  observée ; pertes explicites, pas de D+ ou D− total extrapolé. Les gains/pertes
  observés sur ces blocs ne sont pas un D+ exhaustif.
- Politique R32O1 : montée dès +1 %, descente dès −1 %, 0 % strictement plat ;
  intervalles fractionnaires entre −1 et +1 distingués (« quasi-plat » signé)
  dans les statistiques. Huit catégories, frontières supérieures inchangées.
  Les incertitudes horizontales déclarées par le GPS et verticales déclarées
  aux extrémités produisent une enveloppe **indicative**, jamais certifiée.
- FC et cadence descriptives par groupe de pente candidate (minimum trois
  blocs, 60 s observées ; cadence positive isolée) : ne prouvent ni le relief
  de chaussée, ni la performance en montée. VAM, VAM/FC et notes non calculées
  ici. Jour complet inconnu si observation partielle. Géométrie locale de
  roulage facultative, non retournée par défaut.

## GPX et complément local

Import explicite des octets originaux avec SHA-256, parser GPX historique, choix
explicite lorsqu'il existe plusieurs items. Profil initial issu du GPX (tracé
ou route), jamais modifié ; profils incomplets signalés. Données locales
facultatives : jeu de grilles JSON EPSG:2154, centres de cellules, lignes vers le
nord, source/révision/datum déclarés homogènes ; empreinte du manifeste attendue
depuis l'extérieur et SHA-256 de chaque tuile. Ces empreintes ne garantissent pas
la provenance réelle ou l'exactitude du relief. Interpolation bilinéaire de quatre
valeurs connues, refus NoData/extrapolation/conflit, contrôle intermédiaire à
5 m au maximum sur arêtes jusqu'à 250 m. Géométrie dense dérivée uniquement pour
le calcul descriptif (jamais pour guider). Une lacune masque les extrémités
adjacentes, sans relier artificiellement les altitudes. Pas de mélange de
référentiels ni remplacement d'un relevé complet ; l'alternative n'est utilisée
que si elle améliore la couverture et conserve les réserves géométriques.

Limites pilotes de ressources, pas limite kilométrique produit : 32 tuiles,
1 million de cellules, 24 Mio, 250 000 interrogations, 100 000 points par
géométrie de calcul, 200 000 points cumulés dans la comparaison de candidats.
Pas de réseau impliqué. Les jeux de preuve de ce banc sont synthétiques ;
conversion/lecture d'un vrai MNT (R20D), couverture locale et qualité
altimétrique de référence ne sont pas encore qualifiées. Aucune promesse de
récupération automatique de l'altitude d'un GPX dépourvu de <ele> en l'absence
de source locale exploitable.

## Les quatre configurations

1. Coach plan + parcours proposé : mêmes critères R32O2 sur profil descriptif.
2. Coach plan + GPX importés : mêmes critères de distance, durée de référence,
   relief et fractions de pentes ; choix descriptif seulement sans forcer une
   égalité ou des données inconnues.
3. Sortie libre GPX : profil sans évaluation d'entraînement.
4. Sortie libre GPS sans GPX ni plan : analyse distincte de l'activité STOP,
   indépendante du FIT ; possibilité de profil candidat du relief local sur
   géométrie effectivement acceptée, jamais fusionné avec altitude du téléphone.

Le nouveau traitement est **en lecture seule**, non raccordé à l'écran pilote
R32U et ne remplace pas l'analyse initiale persistée automatiquement. Reste à
intégrer les 12 rubriques, relance/persistance et rapprochement FIT Dura sans
double compte, source MNT réelle et intake R31G2. Aucune activation du coach
ni écriture de données réelles.

## Réception

Tests synthétiques Node (dont seuils signés, lacunes, pause, saut, 150 km de
journal natif ; jeu de grilles, empreintes, NoData, col entre deux points et
critères communs) ; banc navigateur prévu pour le vrai DOMParser GPX et
calcul local hors connexion après import des ressources. Les résultats
d'exécution seront consignés au registre R32K après vérification.

**Sortie extérieure nécessaire : NON** pour R32V seule, banc de calcul.
**OUI à prévoir** à la réception de l'assemblage : GPS réel/FC/cadence,
comparaison altimétrique avec référence indépendante sur portions parcourues,
seuils +1 %, 0 %, −1 %, couverture et données incertaines, GPX importé et
parcours proposé vs activité effectivement réalisée, sortie libre GPS sans GPX
enregistrée et analysée, sauvegarde vérifiée et rapprochement FIT.
Aucune perte réseau/GPS, déconnexion ou déviation provoquée ; manipulations à
l'arrêt ; écran éteint séparé. Pas de manipulation téléphone ni téléchargement
intermédiaire. R32 non clos ; D69 (trois documents complets) à sa clôture.
