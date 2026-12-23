# R35K — contrôle de couverture du profil avant départ (étude non active)

23 décembre 2026. Travail indépendant de la réponse COROS. Le point de
départ réel du cahier V3.35 (ancien contrôle privé R34J) est un profil
connu sur seulement 480 m d'un segment de 34 107,83 m choisi pour forte
exposition MNT. Cette ancienne couverture descriptive ne prouve ni
exactitude de la chaussée ni représentativité et n'est pas une nouvelle
mesure de R35K. Aucun FIT, GPX personnel ou nouvelle dalle n'a été publié.

Le contrôle R35K réutilise les objets exacts préparés par R34B et les
garde-fous de R34I. Il ne refait pas le calcul du profil ni le routage
et n'utilise pas une position déclarée par l'utilisateur. Une alternative
MNT peut être préparée séparément du GPX original, avec consentement à
la source ; même trace et item sélectionné, pas de fusion des axes ou
des références verticales. Pour un parcours généré sans MNT, aucune
altitude inventée. En FREE-GPS sans parcours, aucune anticipation.

## Résultat avant départ (descriptif)

- Distance du profil, mètres dotés d'altitudes acceptées, mètres avec
  classe descriptive connue, pourcentage sur la totalité du profil,
  secteurs inconnus et raisons, plus longue interruption et plus
  longue portion continue connue. La fraction n'est pas un taux de
  pente physiquement qualifiée. Les huit classes D72 restent distinctes,
  et les trois sous-types de la classe neutre sont comptés séparément.
- Un masque personnel R34J exact et encore valide peut être appliqué :
  les blocs contradictoires deviennent indisponibles, les blocs non
  corroborés ne sont pas fictivement promus. Les mètres corroborés
  restent descriptifs, même si les sources concordent.
- Les transitions repérables sur deux portions connues consécutives,
  les portions montantes de classe de moins de 100 m, les trous entre
  classes et l'espace géométrique disponible en amont sont répertoriés.
  Pas d'invention d'une transition dans un trou. La marge de position
  est le proxy pilote R34I (au maximum 28 m), l'anticipation 40 m par
  défaut. Pour une transition, marge géométrique = max(0, min(longueur
  de la portion de classe précédente, anticipation) - largeur proxy).
  Elle indique seulement la possibilité géométrique d'inscrire cet
  intervalle avant la limite ; ce n'est pas un délai de prévision
  vérifié sur route, une calibration GPS ou un déclenchement de coach.
- GPX déclaré et MNT candidate sont évalués chacun sur leur axe propre.
  Pas de transfert ou remplacement automatique de source, de comparaison
  prétendant que les deux axes sont identiques, ni de remplacement
  du choix exact de réservation R32. Une couverture intégrale n'autorise
  aucune cadence cible. Le résultat sert à connaître à l'avance les
  zones qui devront rester silencieuses si la preuve est insuffisante.

Une prochaine utilisation du prévol de parcours pourra signaler ces
lacunes sans exiger une nouvelle sortie. La précision, stabilité,
latence des classes et référence indépendante R31F restent à qualifier
physiquement. Le choix du profil et les huit classes/consignes existantes
ne sont pas modifiés. Aucun accès au téléphone ni au Dura, aucune
manipulation, aucune nouvelle livraison. R34A/B/I/J, R35J et D63/D68/D69/
D74/D75/D76 préservés.

13 nouveaux tests, dont sources distinctes et masque personnel exact,
rampe courte, trous, trace 150 km et refus FREE-GPS. Contrôle syntaxique
local ; CI globale avec dépendances historiques exactes à contrôler.
Le banc Node utilise un adaptateur DOM limité strictement aux fixtures GPX
produites par le générateur existant ; il ne valide pas le parseur XML de
Chrome. Le lecteur GPX historique reste inchangé.


## Suite utile : données de relief ouvertes, avant départ uniquement

Recherche documentaire du 23 décembre 2026 (aucune dalle téléchargée,
aucun test réseau sur un tracé personnel) :

- IGN, [RGE ALTI](https://www.data.gouv.fr/datasets/rge-alti-r) :
  mailles 1 m et 5 m, altitude normale du sol, licence ouverte 2.0 ;
  données d'origine hétérogène, NoData possible, mises à jour du
  produit arrêtées en 2024 en attendant le nouveau référentiel LiDAR HD.
  Priorité à un échantillon de dalles publiques locales, avec provenance,
  datum, édition, empreinte et compatibilité effective documentés.
- IGN, [API altimétrique](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/)
  et [Swagger](https://data.geopf.fr/altimetrie/api/index.html) :
  points/profils, accès ouvert, 5 requêtes/seconde/IP ; aucune preuve
  de compatibilité CORS sur le téléphone, ni de couverture réelle.
  Option avant départ seulement, soumise au choix réseau et à la
  confidentialité ; aucun envoi de GPX/FIT personnel par défaut.
- Le lecteur historique exige EPSG:2154, datum déclaré, TIFF strict,
  empreintes, maximum 6 dalles, 24 Mio/dalle, 96 Mio total et 24 millions
  de cellules par lot. Une couverture de longue distance devra être
  préparée en lots bornés sur les portions pertinentes, sans interpoler
  les lacunes ou convertir silencieusement le datum. Ne pas assouplir
  le lecteur ni supprimer ses contrôles. Un modèle du sol n'est pas
  nécessairement la chaussée (ponts, ouvrages, etc.).
- Premier échantillon réel et couverture à mesurer ; aucune amélioration
  de couverture effective constatée ici, ni dérivation de cadence réelle.
