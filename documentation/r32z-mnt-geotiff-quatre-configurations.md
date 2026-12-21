# R32Z — MNT réel candidat, quatre configurations (NON-ACTIVE)

R32Z ajoute des lecteurs et un contrat de calcul distincts, sans modifier R32V,
R32Y, les schémas de sauvegarde ou le lanceur. Aucun téléchargement réseau depuis
l'application, aucune activation de navigation/coach ni écriture de données
personnelles. Aucun terrain qualifié D63/A27-01.

## Source binaire et calcul
- Reprise privée de l'archive R20D déjà conservée, cinq dalles LiDAR HD IGN
  déclarées ; les cinq SHA-256 correspondent à son manifeste de provenance.
  Lecture des octets originaux sans conversion ni publication de fichiers,
  coordonnées ou mesures individuelles. La récupération déclarée n'est pas la
  date d'acquisition et n'établit pas à elle seule une source authentifiée.
- Lecteur hors connexion **limité au format effectivement rencontré** : TIFF
  classique, float32 non compressé, mono-bande, bande unique, PixelIsArea,
  orientation normale, Lambert-93. Support des deux ordres d'octets, contrôles
  d'offsets/tailles/tags, NoData et empreintes exactes ; refus des autres
  variantes au lieu d'interprétation hasardeuse. Clé CRS 2154 explicite ou
  citation/paramètres Lambert-93 R20D cohérents malgré datum incomplet.
  Référentiel vertical déclaré non vérifié, aucune conversion verticale.
- Centres de pixels, lignes vers le sud, interpolation bilinéaire de quatre
  centres connus ; pas d'extrapolation, ni de jointure implicite entre dalles,
  conflits et NoData masqués. Contrôle des intervalles de cellules bilinéaires
  traversés (frontières et milieux), distinct de l'échantillonnage de relief à
  5 m maximum : un trou étroit ne disparaît pas entre deux échantillons.
  Résultats descriptifs sur géométrie candidate, pas preuve de chaussée,
  ouvrage, stabilité de pente ni dénivelé barométrique.
- Plafonds pilotes de charge : 6 dalles / 96 Mio d'octets / 24 millions de
  cellules, 24 Mio par TIFF ; 250 000 échantillons de relief par géométrie et deux millions
  de contrôles de couverture par revue, 100 000 points de calcul par géométrie,
  200 000 cumulés par comparaison. Refus explicite ou profil incomplet en cas
  d'épuisement, jamais une fausse pente. Aucun plafond kilométrique global ;
  préparation par zones/fenêtres à réaliser pour le territoire/longues sorties.
  Pas de mesure mémoire ou temps sur Android, pas de promesse de couverture.
- Validation privée numérique indépendante (lecture Pillow, mêmes rasters) :
  cinq originaux, 80 002 565 octets, 20 000 000 cellules, 340 sondes
  concordantes (écart max numérique inférieur à 0,00001 m, pas une précision
  altimétrique physique). Requête hors couverture refusée ; ligne géométrique
  fabriquée dans le MNT réel analysée entièrement, pas un trajet routier. Ne
  pas republier les dalles, leur catalogue, les sondes ou les résultats localisés.

## Contrat commun en lecture seule
- Plan coach + parcours généré : profil descriptif soumis aux critères R32O2
  préexistants, identité de géométrie candidate conservée. Jamais de validation
  sportive, aucun objectif fabriqué.
- Plan coach + GPX soumis : octets originaux importés avec identité SHA-256 et
  choix explicite d'item; même logique de critères sur toutes les propositions.
  Une égalité, un manque ou une incompatibilité ne donne pas une validation
  forcée. Comparaison mixte possible ; profil GPX complet préservé et non
  remplacé par le relief du sol.
- Libre GPX : pas de plan ou note, profil et couverture disponibles, absence
  d'altitude ou de MNT exploitable explicitement inconnue. Altitude originale
  et alternative locale restent séparées, aucun remaniement de la trace.
- Libre GPS réellement sauvegardé : journal STOP vérifié; profil MNT uniquement
  sur géométrie de roulage acceptée, méthode/distance séparées du GPS observé,
  aucune imputation de FC/cadence/pente réelle grâce au MNT. Aperçu des 12
  rubriques sur journal exact, sans FIT/historique, non persisté et ne remplace
  jamais le rapport R32Y éventuellement enrichi d'un FIT. Le contrat sans STOP
  réclame l'enregistrement ; ne crée aucune activité.
- Règles signées R32O1 : +1 % montée, 0 % strict plat, −1 % descente,
  valeurs intermédiaires quasi-plat signé, altitude inconnue jamais plate.
  Aucun calcul de cadence cible ni activation sportive.

## Essais et suite
Tests synthétiques Node et Chromium DOMParser/crypto hors connexion (pas de
rechargement de page/Service Worker dans ce banc bibliothèque). Cas 150 km
géométrie répétée fictive, refus de corruption, datum, NoData et couverture.
Le registre R32K consigne les résultats exécutés, distincts des dalles privées.
Le lecteur réel ne qualifie ni chaussée ni territoire national ; le raccord
écran/import local Android et persistance du choix, disponibilité des MNT et
couverture des vrais trajets, historique utilisateur/comparaisons et
qualification de la pente restent à faire. Aucune modification R32Y ou du
rapport réel. Le test terrain R31F de référence indépendante reste nécessaire.

**Sortie extérieure nécessaire : NON** pour R32Z (lecture de MNT, calcul et
comparaison banc). **OUI pour l'assemblage** : préparer parcours et MNT à
l'arrêt, comparer avant/après les quatre modes avec référence indépendante
sur +1/0/−1 %, GPS/Polar/Wahoo, sauvegarde STOP, rapport 12 rubriques, FIT
facultatif et non double comptage, sauvegarde et copie isolée à l'arrêt ;
aucune perte ou déviation provoquée, GPS habituel prioritaire, écran éteint
séparé. Aucun geste téléphone ou téléchargement intermédiaire. R32 non clos,
D69 (trois documents complets) à sa clôture.
