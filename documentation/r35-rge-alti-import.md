# R35L — préparation locale RGE ALTI et sondage public de l'API IGN
23 décembre 2026 — étude non active, aucune intervention cycliste.

## Acquisition : sources distinctes et état réel

- [Fiche publique RGE ALTI](https://www.data.gouv.fr/datasets/rge-alti-r),
  IGN, Licence Ouverte 2.0. Maillage 1 m / 5 m ; produit du sol, mosaïque
  de sources hétérogènes, mise à jour des données arrêtée en 2024 en
  attente du nouveau référentiel LiDAR HD, zones NoData possibles.
- [Descriptif de livraison v2](https://data.geopf.fr/annexes/ressources/documentation/DL_RGEALTI_2-0.pdf),
  pp. 4–5 et 7 : altitudes livrées en ASCII Grid, 1 000 x 1 000 valeurs,
  empreinte de 1 km x 1 km au pas 1 m ou 5 km x 5 km au pas 5 m,
  volume indicatif 5–10 Mo par fichier ASCII. Les TIFF 8 bits de
  métadonnées ne sont PAS les rasters d'altitude. Les informations de
  livraison/édition/source et de référentiel sont à conserver.
- [MNT LiDAR HD](https://www.data.gouv.fr/datasets/mnt-lidar-hd) :
  maillage 0,50 m, dalles km², GeoTIFF ; la fiche publique annonce la
  version 5 m comme future. Ne pas présumer sa disponibilité effective.
  R20D avait déjà traité cinq dalles LiDAR HD réelles. Un sondage WFS
  public borné à une entrée (sans géométrie personnelle) n'a pas répondu
  dans le délai de connexion choisi. Aucune nouvelle dalle n'a été acquise,
  aucune archive départementale volumineuse téléchargée.
- [API altimétrique IGN](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/),
  maximum 5 requêtes/s/IP, points et profils limités à 5 000, valeur -99999
  en absence de donnée, altitude arrondie au centimètre (pas précision
  physique au centimètre), source identifiée par resource. Option
  hors roulage, consentement réseau distinct et aucune transmission de
  trajet privé sans autorisation explicite.

### Sondage réseau effectivement exécuté depuis l'environnement de travail

Le 23/12/2026, 2 appels HTTPS GET au service officiel
`data.geopf.fr/altimetrie/1.0/calcul/alti/rest/`, ressource
`ign_rge_alti_wld`, en reprenant uniquement les coordonnées de l'exemple
publié par l'IGN (1.48/43.54 et 1.49/43.55), sans donnée du cycliste ;
aucun identifiant, FIT, GPX, compte COROS ou position actuelle.

| Requête | Résultat observé |
|---|---|
| elevation.json, 2 points | HTTP 200, JSON 194 octets, 2 altitudes : 164,34 et 141,33 m, précision déclarée variable ; SHA256 9bedb0ad942485939a551f74f3deb89751c2a0ab82dba99f9e34e307d9ef4e72 |
| elevationLine.json, mode simple, sampling=21 | 21/21 valeurs dans la plage plausible, min 141,33 m, max 164,34 m, 3 523 octets, SHA256 3cf097db823775b388b3a41ae8719d0a2488167f134e28fb384357ae778c7dc1 |

Le premier HTTP portait un en-tête Access-Control-Allow-Origin: * ;
cela ne vaut pas test depuis Chrome Android, ni preuve de disponibilité
hors connexion. La ligne est celle de l'exemple public, pas une route
cyclable identifiée. Les réponses et empreintes ne certifient pas la
chaussée, la précision, ni une source barométrique indépendante.
Aucun fichier personnel ou résultat d'une route personnelle n'a été publié.

## Convertisseur R35L

`rge-alti-import.mjs` importe de manière locale un lot de grilles
ASCII Grid normalement livrées par le RGE ALTI 2.0. Entrées explicitement
consenties, métadonnées externes déclarées (produit, date d'édition,
EPSG:2154, IGN69, pas, centre du pixel nord-ouest attendu, SHA-256 des
octets d'origine). Le fichier ASC ne contient pas de CRS : refus en cas
de métadonnée absente, incohérente, mauvaise empreinte ou emprise hors
du périmètre pilote métropolitain existant. L'empreinte atteste seulement
l'intégrité par rapport à la valeur attendue, pas l'authenticité IGN ;
le datum est déclaré et non indépendamment vérifié. Les règles de
France entière restent, adaptation hors Lambert-93 à étudier séparément.

- Pas 1 m ou 5 m, dimension exacte 1 000 x 1 000, registration
  xllcorner/yllcorner ou xllcenter/yllcenter sans mélange ; premier rang
  au nord ; position des centres inchangée. NoData converti en -9999 ;
  aucun remplissage, aucune interpolation de trou, pas de rééchantillonnage.
  Valeurs hors plage physique/nombre invalide/ligne incomplète/refus ;
  original intact. Passage float32 et erreur maximale numérique
  mesurée, non assimilée à la précision du terrain.
- TIFF dérivé de 4 000 000 octets de pixels + en-têtes, réouvert et
  vérifié via le lecteur strict R32Z historique (EPSG:2154, PixelIsArea,
  float32, strip unique, manifeste/empreintes). Reçu source -> TIFF
  dérivé, deux empreintes et tailles. Lot max 6 dalles, budgets bruts
  et terrain bornés ; un 5 km x 5 km représente 25 km² nominaux et 6
  dalles de ce type 150 km² nominaux sans chevauchement. Ce chiffre ne
  mesure aucune couverture de trajet, notamment aux frontières.
- **Joint de dalle** : même pour deux faces adjacentes, le lecteur
  ne couvre pas l'intervalle entre derniers et premiers centres.
  Préserver ce trou : aucune interpolation arbitraire. Une préparation
  ultérieure pourra utiliser des halos provenant de vraies cellules
  adjacentes en gardant source/datum/édition, sinon rester silencieuse.
  Pour les longues distances, traiter des lots partiels contrôlés, pas
  de relèvement des limites mémoire, pas de plafond global de kilométrage.
- Aucun stockage, accès Bluetooth ou GPS, modification du parcours
  ou installation, aucune cible ni activation. Les tests de conversion
  utilisent de vraies dimensions documentées mais des altitudes fabriquées,
  avec réouverture du lecteur historique. La conversion d'une vraie
  livraison ASC IGN, l'usage Chrome sur téléphone, les jointures et
  la couverture effective doivent encore être mesurés. 7 tests locaux
  réussis avant publication de l'étude ; CI globale à vérifier.

Suite utile : obtenir une vraie dalle ASCII ou une petite livraison
publique bornée ; comparer sa lecture au fichier original et vérifier
les jointures et la couverture de parcours publics/non personnels avant
essai privé local. En parallèle, la requête altimétrique en ligne avant
départ constitue un candidat, jamais une source pour le FREE-GPS hors
connexion. DURA reste prioritaire pour la télémétrie instantanée.
D63, D68, D69, D74, D75, D76 et les quatre modes préservés.
