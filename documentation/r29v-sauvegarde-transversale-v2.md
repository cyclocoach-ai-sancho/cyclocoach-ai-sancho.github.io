# R29V — Extension versionnée de la sauvegarde transversale A27-09

NON-ACTIVE. La sauvegarde R29C1/C2 à 29 bases et ses lecteurs/restaurateurs
V1 restent inchangés. Nouvelle version V2 (31 bases autorisées et 5 clés
locales), ajout du catalogue de cartes V4 et du registre des propositions
V4. Aucun balayage des autres données navigateur ou origines. Les bases
de fixtures identifiables, les candidats de restauration V1 et V2 et les
éléments temporaires restent hors inventaire opérationnel. Une base
CycloCoach inconnue ou une structure inattendue est refusée plutôt que
silencieusement omise.

## Format et vérification

- Nouveau format CCAI-origin-snapshot-v2 / CCAISNP2, codec CCAIREC2.
  Conservation exacte des types et octets du codec précédent. Les grandes
  chaînes (plus de 65 536 unités UTF-16) sont encodées comme parties
  binaires UTF-16LE afin de préserver exactement les données et caractères
  cartographiques, même les unités de substitution isolées, sans les
  faire grossir dans les métadonnées JSON. Les structures non prises en
  charge, références partagées et budgets du codec restent des refus
  explicites. Pas de garantie RAM ni de capacité globale.
- Réemploi du transport multivolume authentifié R29B1, confirmation
  double de la phrase secrète, déchiffrement comparatif des volumes,
  capture en transactions de lecture et relectures complètes avant
  clôture. Pas d'atomicité revendiquée entre bases. Phrase secrète
  non conservée et non récupérable en cas de perte.
- Dans les deux nouvelles bases : vérifier schéma exact des magasins,
  clés hors ligne, propriété autoIncrement du journal, correspondance
  entre métadonnées et paquets bruts par les empreintes, version, nombre
  de paquets et d'octets. Vérifier les empreintes de couverture, la
  longueur des propositions, rejouer les événements présentés/choix/
  associations FIT pour vérifier l'état correspondant. Aucun FIT associé
  n'est considéré comme preuve de parcours roulé exactement.
- Rejouer ces vérifications lors de la lecture V2. Une archive incomplète,
  altérée, incohérente ou de mauvais format ne donne pas une restauration
  validée. Les sauvegardes V1 continuent d'être restaurables avec leur
  lecteur V1 ; ne pas relabelliser une archive ancienne comme V2. Les
  deux candidats isolés sont distincts et partagent le verrou de
  restauration existant. Les copies incomplètes peuvent être consultées
  et supprimées de manière explicitement ciblée comme en R29C2, sans
  promotion ni suppression automatique de copies vérifiées.

## Banc

Tests unitaires : ancien inventaire et manifeste conservés, nouvelles
bases et exclusion des fixtures, schéma des nouveaux magasins, grande
chaîne au-delà du budget de métadonnée V1 et octets exacts, vérification
sémantique du catalogue et du journal, altérations détectées.

Banc Chromium sur profil temporaire distinct et données fictives :
sauvegarde V1 avec FIT et réglages, création effective des deux nouvelles
bases par les API existantes, restauration V1 toujours possible,
sauvegarde et restauration V2 hors ligne, absence de clôture refusée,
sources inchangées. Simuler une purge **uniquement des sources fictives**,
restaurer un candidat isolé, puis recopier les deux nouvelles bases
dans des noms de fixtures séparés pour relire leurs données via les
API de catalogue et de mémoire réelles. Ne jamais recréer les bases
opérationnelles live ni activer l'application. Les vérifications
sémantiques de réintégration de ces deux bases sont donc des essais de
fixture et non une migration opérationnelle sur Android.

Toujours ouverts : sauvegarde d'un jeu personnel réel dans Téléchargements/
Drive, restitution opérationnelle consensuelle, ensemble des origines et
contrôles Android, performance et stockage réel, intégration de l'interface
finale. A27-09 n'est pas clôturée par un essai synthétique. D68/D69
maintenus et test terrain R29A5 inchangé.
