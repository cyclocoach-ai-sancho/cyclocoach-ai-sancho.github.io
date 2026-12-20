# R30D — journal de reprise de restauration (banc non actif)

R30C a démontré la reconstitution de noms opérationnels dans un profil
Chromium neuf de fixture. R30D qualifie le comportement face à un arrêt
du processus, sans introduire de restaurateur personnel ni activer
une fonction coach/navigation.

## Journal et barrage de lecture de fixture
- Exclusivement loopback HTTP 127.0.0.1, mode fixture et exclusivité
  déclarés. Le journal IndexedDB de fixture est distinct des bases
  opérationnelles. Il enregistre version, identifiant du run, empreinte
  du snapshot de fixture, cibles qualifiées, noms temporaires exacts,
  intentions de création et empreintes des réglages prévus. La phrase
  secrète, les FIT, GPX et valeurs de réglage n'y sont pas inscrits.
  Écriture à durabilité stricte avec relecture avant la création.
- Crochets additionnels à R30A / R30C : enregistrer les noms des fixtures
  avant leur création, les intentions de création des cibles et les
  intentions locales avant chaque écriture. Les anciens bancs emploient
  des crochets sans effet. Prévol R30C expose les noms du manifeste
  autorisés pour limiter précisément la portée du journal.
- États BUILDING, ROLLBACK, ROLLED_BACK, VERIFIED. BUILDING et ROLLBACK
  bloquent la lecture de données restaurées par le banc, même lorsque
  le nombre attendu de lignes est présent. ROLLED_BACK permet uniquement
  la nouvelle tentative complète avec la *même archive* authentifiée.
  VERIFIED n'est inscrit qu'après double comparaison complète et
  suppression des fixtures/spool. Au démarrage, le banc relit
  l'empreinte du snapshot : état VERIFIED seul insuffisant, modification
  après coup = REVIEW. Pas d'autorisation d'ouverture de l'application
  réelle ; ce contrôle n'est pas branché à son démarrage.
- Récupération explicite, identifiant exact du journal, sous verrou
  exclusif de cycle de restauration. Supprimer uniquement les intentions
  de création précédemment persistées et noms temporaires enregistrés.
  Une cible devenue présente sans intention de création est protégée,
  conflit déclaré. Une clé locale présente dont l'empreinte ne correspond
  pas à son intention est protégée. Ne jamais effacer les autres données
  ni une restauration VERIFIED. Le nettoyage est idempotent après une
  interruption ; l'état ROLLED_BACK n'est validé qu'après contrôle du
  retour à la cible vide et du nettoyage du spool.
- Le journal utilise délibérément l'espace de fixture exclu des anciens
  inventaires. Un futur journal opérationnel doit être traité explicitement
  par le nouvel inventaire et le barrage de démarrage réel. Le contrôle
  d'empreinte à chaque ouverture vise une **copie juste restaurée** :
  il ne convient pas tel quel à une base qui évolue normalement après
  sa mise en service. Les écritures concurrentes d'anciens onglets
  et la perte des données navigateur ne sont pas couvertes par ce test.

## Banc SIGKILL
CI Linux, profils source et cible jetables distincts. Trois vrais arrêts
SIGKILL du seul groupe Chromium créé par le test, avec point de pause
déterministe : après première base matérialisée ; pendant le nettoyage
après première suppression ; après restauration exacte et avant marqueur
VERIFIED. Au redémarrage, blocage systématique des deux premiers états,
conflit de cible inattendu préservé, confirmation obligatoire, reprise
du nettoyage, archive complète authentifiée à nouveau et reconstruction
exacte, redémarrage propre, protection contre effacement/écrasement,
détection d'une modification fictive après preuve. Comparaison de
l'origine source séparée. Le journal n'est pas une transaction globale ;
des dernières écritures non durables peuvent être perdues lors d'un
arrêt brutal. Pas de preuve de résistance à panne matérielle ou purge.

Aucune donnée personnelle, aucun déploiement d'une restauration en
service, aucun nouveau test téléphone. Réintégration réelle et
qualification Android A27-09 restent ouvertes. D68/D69 et R29A5
inchangés.
