# R31G2 — restauration V3 par blocs, NON-ACTIVE
21/12/2026. A27-09, D68/D69.

Retour Android : R31G a copié et relu 16 fichiers chiffrés, 119,8 Mio.
Puis Phase RESTAURATION « Failed to fetch », dernier compteur 3/9.
Le sélecteur n'est plus en cause au stade de l'écriture ; la cause exacte
de la panne reste ouverte. Aucune copie vérifiée par cette tentative.
La sauvegarde R29Y était authentifiée, 9 enregistrements, 7 bases, copie
Drive déclarée. Aucun contenu privé publié.

Banc indépendant R31G2 : mêmes formats/chiffrement/ordre/empreintes,
réception R31G inchangée. Pour V3 uniquement, décodeur compatible
octet pour octet évitant Response(blob.stream()).blob(). Prévalidation
intégrale sur vues Blob/File du spool sans les persister ; lors de
l'écriture, détacher les binaires via lectures arrayBuffer par blocs
de 2 Mio (le Blob reconstitué peut néanmoins occuper toute sa taille).
Écrire chaque ligne de la copie isolée et la relire immédiatement,
comparaison exacte à la ligne canonique puis empreinte. Prévalidation
complète avant écriture, preuve persistante après suppression du spool
clair, avant marqueur VERIFIED. Nettoyage des réceptions chiffrées
après réussite. Aucun changement de format, R29Z/R31G ou des chemins
V1/V2 ; pas d'activation ni écrasement. Diagnostic par numéro de ligne
et phase, sans contenu personnel ; causes navigateur génériques
restent possibles. Les candidats incomplets ne sont jamais activés.

Essai synthétique : 119,75 Mio de données binaires, 9 lignes, 7 bases,
16 fichiers. Refus simulé de Response.blob par TypeError, grand File
en ligne 4, Blob et ArrayBuffer, vérification hors ligne dans contexte
indépendant, aucun accès opérationnel. L'essai bureau ne garantit
ni mémoire de pointe ni OPFS/IndexedDB en navigation privée Android.
Le traitement réduit la rematérialisation mais ne borne pas la taille
d'un objet métier ou le coût global. La copie de test privée est
temporaire ; A27-09 reste ouverte jusqu'à preuve terrain et restauration
opérationnelle qualifiée distincte. Aucune livraison intermédiaire.
