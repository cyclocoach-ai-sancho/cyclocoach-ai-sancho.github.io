# R29W — Sauvegarde transversale compacte V3 (non active)

Complément de R29V (V2), sans retrait de fonction D68 ni livraison intermédiaire D69.
L'inventaire source reste celui de V2 (31 bases, cinq clés locales). La restauration
est isolée, sans commutation vers les données restaurées, sans activation coach/GPS.
Aucun dossier personnel, carte, trace réelle ni secret n'est inclus dans le dépôt.

## Format
- Magic enregistrement `CCAIREC3`, snapshot `CCAISNP3`, schéma `CCAI-origin-snapshot-v3`.
- Au-delà de 65 536 unités UTF-16, choisir UTF-8 seulement si le texte est bien formé
  et si le nombre d'octets UTF-8 est inférieur ou égal au nombre d'octets UTF-16LE.
  Sinon, conserver UTF-16LE exact, y compris les surrogates isolés. Pas de normalisation.
- Comptage sans allocation intégrale, encodage par blocs respectant les paires de
  surrogates, décodage UTF-8 strict et continu préservant un éventuel BOM.
- Le lecteur vérifie tailles, unités, index, octets restants; le snapshot recalcule et
  compare chaque enregistrement canonique avant validation.
- Transport chiffré authentifié inchangé, double saisie et vérification après
  déchiffrement; contrôle final de la source, relecture après suppression du spool
  et vérification sémantique du catalogue et de la mémoire des choix.
- V1/V2 restent accessibles via leurs lecteurs/restaurateurs dédiés; pas de
  réinterprétation d'un ancien format en V3. Les restaurations V3 possèdent leur
  propre base de candidats. Le nouvel inventaire ignore les trois bases de staging.
  Un ancien export peut refuser un inventaire enrichi par une base de staging plus
  récente : utiliser V3 pour les nouveaux exports.
- Les banques de test ne qualifient ni Android, ni les quotas de Chrome, ni le pic
  mémoire, ni une restauration réelle. Le choix UTF-8 n'est pas une compression
  générale; la taille du stockage IndexedDB lui-même n'est pas modifiée.

## Validation
Tests de non-régression V1/V2 et V3 : textes ASCII > 16 Mio, Unicode dense,
BOM et paires à cheval sur les blocs, surrogates isolés, invalidité UTF-8, tailles
et octets résiduels, exclusion de staging, anciens manifestes et données binaires.
Banc Chromium isolé hors ligne : V1 et V2 restaurables, V3 plus compact,
export multivolume authentifié, refus d'une clôture absente, sources intactes,
restauration après purge simulée, réouverture des adaptateurs V4 de test,
restauration V2 après V3.
Le contrôle privé des 16 charges cartographiques est conservé localement.
A27-09 reste ouvert : pas de sauvegarde personnelle effective ni de restauration
dans les bases opérationnelles. Aucun changement de la sortie terrain R29A2.
