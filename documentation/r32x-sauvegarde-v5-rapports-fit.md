# R32X — Sauvegarde V5 : rapports, FIT et catalogue logique

**BANC / NON-ACTIVE.** Les formats snapshot V1–V4, les 32 bases V4,
les 5 clés locales, les écritures R32U et le contrat du journal R32R
restent inchangés. Nouveau format distinct `CCAISNP5`,
`CCAI-origin-snapshot-v5`, records CCAIREC3 inchangés. 33e base
`cyclocoach-native-coach-reports-v1` version 1 : stores `fits` (clé
SHA-256 exacte, aucun index) et `reports` (clé d'activité, index SHA FIT
unique optionnel). Aucun auto-incrément. Les FIT non associés, y compris les
variantes, sont conservés sans créer une activité supplémentaire. Un rapport
sans FIT est valide. L'ancien V4 refuse une origine enrichie, plutôt que
d'omettre les résultats ou les FIT. Les noms exacts de staging V1–V5
et les fixtures R32R/R32W sont exclus ; les noms inconnus restent bloquants.

## Persistance et intégrité

- Écriture réservée à l'origine loopback sécurisée du banc, vérification
  du marqueur de récupération. Pas de writer sur l'origine publique,
  données DEVICE synthétiques seulement.
- FIT importé explicitement : bytes exacts, CRC/structure/session cyclisme,
  SHA-256, insertion idempotente et relecture. Le raw est conservé même si
  la revue d'association reste à faire. Variante différente refusée comme
  remplacement d'un lien déjà confirmé, son original reste conservé. Pas
  de transfert COROS, de mutation GPX/FIT ou d'effacement.
- Après STOP, rapport 12 rubriques R32W persisté via wrapper, relançable si
  absent. Confirmation du SHA exact et seule concordance spatio-temporelle
  de l'inventaire natif avant association. Rapport et référence au FIT
  original seuls ; pas de copie des bytes dans le rapport. Valeurs dérivées
  recalculées depuis les originaux, arbre détaché lossless pour le codec.
- Validation de capture/analyse d'archive : les rows des deux bases sont
  rapprochées dans le même instantané de lecture, journaux DEVICE intègres,
  STOP et tête exacts, aucun rapport orphelin/pré-STOP, aucun lien FIT
  orphelin ou double, bytes originaux revalidés, rapport strictement
  égal au recalcul (y compris distinctions null, NaN, absence et −0).
  Une analyse ou un rapport manquants préservent le STOP ; journal non clos
  préservé sans reprise automatique. En présence d'un conflit nouveau dans
  l'inventaire, la validation refuse tant qu'il n'est pas résolu.
- Capture readonly de chaque base et comparaison binaire complète répétée
  avant/après clôture, refus si source modifiée ; **pas d'atomicité
  inter-bases**. Sélecteur V1–V5 suivant clôture authentifiée, vérification
  d'une sélection avec reçu exact sans restaurer ; staging V5 indépendant
  et relecture persistante après suppression du spool ; candidats VERIFIED
  protégés. Restauration réelle/remplacement/admission V5 non autorisés.
  Les journaux d'admission historiques R30E ne sont pas étendus à V5.
  Pas de limite kilométrique globale ; mémoire et ressources Android,
  total de stockage et capture très volumineuse encore à qualifier.
  R32I avertissement de budget et R31G2 réception binaire restent à
  raccorder à l'écran.

## Catalogue historique sans doublons

Projection en lecture seule sur le catalogue R23B validé et les deux sources
natives vérifiées. Si SHA exact confirmé déjà représenté dans un FIT primaire
ou alternatif : un seul identifiant historique logique enrichi du journal
natif, métadonnées UTC cohérentes et unique recouvrement requis. Recouvrement
historique sans SHA exact, dates incompatibles ou journaux natifs superposés
restent en attente ; aucun deuxième comptage. Un STOP sans recouvrement devient
une activité native distincte. Un journal non clos, un FIT original en attente
ou une variante non confirmée ne crée aucune seconde activité. Pas de somme
des distances/durées, pas de réécriture du catalogue. Raccord de lecture prévu
sur `rebuildCandidate` (archive locale et delta existants revalidés) ;
bancs réalisés sur catalogues synthétiques, exhaustivité de l'historique
opérationnel non prouvée, pas de migration/écriture globale. L'import FIT
historique seul existant reste distinct. Aucune activation du coach, cible,
guidage ou qualification de pente.

## Réception

Tests Node sur inventaire, V4/V5, schéma et cross-validation, refus des
altérations/orphelins, reprise de STOP, comparaison du catalogue et
non-double-comptage. Banc Chromium prévu : source et cible temporaires,
écriture synthétique de rapports V5, FIT associé et variante non associée,
original inchangé, export V4 antérieur puis V5 chiffré, contrôle reçu et
restauration isolée, relire les deux originaux exacts et les rapports
après fermeture. Résultats à consigner au registre R32K après exécution.

**Sortie extérieure nécessaire : NON** pour R32X seul (stockage et catalogue).
**OUI à programmer** après assemblage : quatre configurations de sortie,
GPS/FC/cadence réels, altitude +1/0/−1 et référence indépendante, sauvegarder
STOP et rapport, importer facultativement FIT Dura de la même sortie,
vérifier liaison sans double compte et éventuelle variante, vérifier export
et restauration isolée à l'arrêt sans effacer original, comparer sur parcours
différent. Pas de déviation ou déconnexion provoquée, ni manipulation en
roulant. Écran éteint séparé. Aucun geste téléphone ni téléchargement
intermédiaire. R32 non clos, D69 exige cahier des charges, dossier maître
et audit entiers à sa clôture ; étape suivante : écran et intégration des
sources, R31G2, budget R32I, MNT réel, qualification Android avant activation.
