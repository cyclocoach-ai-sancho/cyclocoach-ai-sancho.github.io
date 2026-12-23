# R38T — intégration de la relecture STOP au banc terrain (NON-ACTIVE)

23 décembre 2026. Dérivée locale distincte de R38O, qui reste intact avec
son cache et ses preuves antérieures. L'assemblage R38O écran/son/prévol
est réutilisé sans changement. Un seul recorder/source et un seul port audio,
GPS, FC/cadence, bips et hydratation, bilan subjectif après STOP, FIT distinct,
Dura facultatif à l'arrêt, export CCFT, fonctions existantes conservés.
Garde locale stricte R38T (loopback, contexte sécurisé, top-level, consentement
transitoire), aucune publication de la page sur l'origine finale ni activation.
Même namespace terrain non opérationnel, pas de réinstallation/restauration.

## Intégration

Dans le rapport durable 12 rubriques, une seule nouvelle opération
facultative « Évaluer les directions après la sortie ». Le bouton principal
reste désactivé jusqu'à la sélection du fichier privé `.ccstudy` (un fichier,
8 Mio maximum) ET la confirmation arrêt/autres onglets. Retour possible au
rapport à tout instant. Le fichier fournit le paquet exact, la recette R38R,
et les empreintes; lecture mémoire seule, sélection effacée immédiatement,
pas de réseau, écriture, import GPX/FIT ou nouvelle activité. La vérification
interne des empreintes n'est pas une signature de provenance. Le verrou
R38H doit toujours refuser; la relecture R38S s'exécute sous bail commun et
compare le même STOP avant/après. Le résultat de session est affiché en
compteurs agrégés (positions, fenêtres, anticipation, imminence, passages)
sans identités/coordonnées, sans jouer le son ni afficher une instruction à
suivre. « Aucune fenêtre observée » n'est pas un échec rétrospectif de
navigation si le cycliste n'a pas suivi la trace ou si le GPS est insuffisant.
Fichier incorrect : retour au rapport, résultat effacé, journal préservé.
Cette relecture ne remplace ni le rapport courant ni le FIT ni le bilan écran/son.

## Preuves logiciel

- Cache distinct R38T : 160 ressources publiques exactes, manifeste scellé.
  Aucun actif privé, ni fichier de comparaison, ni fixture intégré au cache.
- 15/15 tests ciblés : 12 tests hérités sur la nouvelle version intégrée
  (fermeture de cache, scope, source/recorder/audio, rapports et sauvegardes,
  commandes, etc.), 3 nouveaux (fixture synthétique, refus de fichier,
  intégration commande après STOP). Les modules gardés hors point d'entrée
  restent byte-identiques aux gardes historiques.
- Fichier de comparaison exact privé de 692 712 octets généré hors dépôt;
  lecture par le nouvel adaptateur et rejeu du journal synthétique R38S
  1 Hz : 5 approches, 5 imminentes et 5 passages projetés. R38H strict
  toujours RESTRICTIONS-UNRESOLVED. Aucune valeur terrain ou direction réelle.
- Workflow ciblé R38T préparé pour Chromium réel, cache hors connexion,
  journal *fabriqué* saisi via API terrain, sélection fichier, retour rapport,
  comparaison empreinte base avant/après et rejet fichier invalide. Résultat
  encore inconnu à l'écriture de cette note; réception Android non observée.

## Suite

Dès réception Chromium du nouveau banc, vérifier l'accès sur téléphone
et l'assemblage physique à l'arrêt (aucune manipulation exigée maintenant).
Préparer une unique séquence de départ, et préserver le choix libre du
cycliste. Le fichier privé peut être utilisé après STOP, pas en circulation;
aucun téléchargement intermédiaire maintenant. La relecture CCFT externe
reste à raccorder si nécessaire. L'origine finale D76 ne change pas; ne pas
contourner le verrou d'accès local en indiquant un lien public non fonctionnel.
D63/D68/D69/D74/D75/D77 et A27 inchangés. Le module reste ouvert, aucun
cahier/maître/audit partiel livré.

## Réception Chromium obtenue — complément du même 23 décembre

Run GitHub Actions **51345723262**, job **158628124300**, completed/success,
logs relus : 15/15 tests, puis 5 contrôles Chromium réels : cache scellé (160
ressources), rechargement hors réseau et consentement réinitialisé, rapport
original de 12 rubriques, revue STOP hors réseau avec empreinte binaire du
snapshot identique avant/après, refus fichier invalide et rapport conservé.
Zéro requête externe. Journal entièrement synthétique de provenance DEVICE
réservée au banc de test, aucune acquisition physique. Pas de voix de
navigation jouée. Accès Android réel et ouverture publique distincts, non
validés par ce contrôle. Référence du code exercé :
`6ff6a4904e1b19f6eeb52bc90e57bc5385d17dee`.
