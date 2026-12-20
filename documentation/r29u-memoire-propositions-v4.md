# R29U — Mémoire locale des parcours présentés, choisis et associés à un FIT

NON-ACTIVE. Extension indépendante de R29T et de la mémoire des FIT R27J.
Aucune modification de la politique routière, des FIT originaux, du
générateur antérieur, du coach ou de la navigation.

## Empreinte de couverture

À partir d'une boucle vérifiée par R29T, construire l'union des intervalles
sur les voies physiques (identifiant de voie et paire exacte de sommets de
la source), indépendamment du sens, de la rotation et du point de départ.
Une subdivision R29S retrouve les fractions du segment original. Un accès
répété n'est compté qu'une fois pour cette empreinte de couverture unique ;
la longueur réellement proposée reste enregistrée séparément. La présence
des mêmes portions ne signifie pas l'identité de la séquence empruntée.
L'empreinte est liée à la révision cartographique (dataset, snapshot,
profil), validée et hachée. Ne pas comparer des révisions différentes
ou des longueurs source incohérentes, plutôt que déduire une absence de
recouvrement. Pas de coordonnées GPS dans cette empreinte.

La comparaison consultative indique séparément le recouvrement maximal
avec les parcours précédemment présentés, actuellement sélectionnés,
écartés, et associés à un FIT, en part de longueur du candidat et de la
plus petite couverture. Elle compte les répétitions de couverture, pas
des parcours nécessairement identiques. Une absence de correspondance
ne prouve pas la nouveauté. La date de présentation peut limiter la
fenêtre de comparaison ; pas de sélection automatique ni de classification
sportive. Budget de comparaison paramétrable (pas de limite globale de
distance ni de nombre de parcours stockables), résultat limité explicite,
sans suppression silencieuse.

## Registre IndexedDB local et isolé

- Présentation = un appel explicite du composant qui a réellement présenté
  le candidat, avec identifiant propre de proposition et horodatage.
  Générer ou calculer un candidat ne crée pas une présentation. La
  réutilisation idempotente du même identifiant et des mêmes données est
  permise, une réutilisation contradictoire est refusée.
- Choix explicite (sélectionné ou écarté), événement distinct ; les
  modifications successives du choix sont historisées. Le choix courant
  n'indique jamais qu'une sortie a été réalisée.
- Associer explicitement un FIT dédupliqué (identifiant SHA-256 fourni par
  la chaîne d'import vérifiée) déjà traité comme sortie routière par R29T
  et présentant un recouvrement identifié non nul avec le candidat.
  Recalculer l'empreinte de couverture et la distance du candidat avant
  liaison ; conserver le recouvrement mesuré et la référence du FIT.
  Cette association n'est pas une preuve d'authenticité du FIT par le
  registre, ni une assertion que l'intégralité du parcours proposé a été
  roulée. L'historique effectivement observé reste celui des FIT.
- Stockage séparé des empreintes, états de propositions et événements,
  écritures atomiques, refus de conflits, relecture et contrôle SHA-256
  des empreintes lors de la comparaison. Les métadonnées et identifiants
  sont privés et locaux ; ne transmettre aucun FIT brut, trace GPS ou
  coordonnée. Aucun effacement de base ancienne. Aucun recours réseau.
- IndexedDB n'est pas une sauvegarde indépendante et peut être purgé.
  La persistance sur Android, la demande de stockage persistant, les
  exports chiffrés de ce registre et la protection des données de A27-09
  restent à intégrer/qualifier. Le composant d'interface de l'application
  finale reste à relier au registre.

## Vérification

Tests synthétiques : recouvrement partiel et incompatibilité de révision,
empreinte stable sous rotation, inversion et départ virtuel, validation
des intervalles et longueurs, transitions de choix, liaison FIT séparée,
idempotence et conflits. Banc de navigateur Chromium de bureau : import
de données fictives, absence de présentation implicite, écritures hors
ligne et concurrentes, séparation choix/association FIT, refus de
liaison incohérente, budget de comparaison, fermeture et réouverture du
profil temporaire, relecture hors ligne, aucune trace brute en base.
Ce test ne qualifie pas un rechargement complet de l'application hors ligne
ni son exécution sur Android. Banc privé sur les cartes et historiques
disponibles : empreintes de trois boucles, rotations et inversions
autorisées, recouvrements et liaison à un FIT local ayant une correspondance
identifiée. Données privées absentes du dépôt. D68/D69 maintenus.
