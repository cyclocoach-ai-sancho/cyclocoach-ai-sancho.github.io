# R30A — reconstitution des schémas et des enregistrements (NON-ACTIVE)

R29Z prouve l'authentification et la copie isolée. R30A éprouve la conversion
de l'archive en véritables bases IndexedDB. Ce n'est pas un restaurateur des
bases opérationnelles et aucune interface personnelle n'utilise ce banc.

- Consentement explicite et mode fixture obligatoires. Authentification de
  la chaîne complète et de la clôture, choix du décodeur V1/V2/V3, analyse
  canonique et sémantique complète avant création des bases de test.
- Noms de destination générés par UUID, exclusivement espaces de fixtures
  distincts. Aucune destination fournie par l'appelant, aucun `put` dans
  les sources. Refus d'un nom existant, création des magasins, keyPath,
  autoIncrement, index (y compris unique, composé, multiEntry), insertion
  via `add`. Pour une clé inline, vérifier que la clé rendue par IndexedDB
  correspond à la clé archivée. Restituer les clés locales dans un magasin
  isolé, sans toucher localStorage. Les enregistrements absents restent absents.
- Comparaison de chaque ligne dans l'ordre des clés : codec exact de la
  version de l'archive et empreinte par blocs. Vérifier les schémas, les
  comptes, aucun enregistrement supplémentaire ni perte de clé locale.
  Relecture après retrait du spool OPFS, puis après l'essai optionnel des
  adaptateurs. Effacer uniquement les noms effectivement créés par
  l'invocation, y compris si refus ou interruption normale.
- **Limite IndexedDB** : l'état courant du générateur autoIncrement (après
  suppression d'anciennes clés, par exemple) n'est pas exposé en lecture.
  Les clés encore présentes et le paramètre autoIncrement sont préservés,
  pas la position exacte du prochain générateur historique. Cette propriété
  devra être qualifiée par adaptateur avant toute réintégration opérationnelle.
  Une archive seule ne permet pas de prouver cette position en V1/V2/V3.
- Un arrêt brutal du processus peut laisser des fixtures temporaires,
  pas une activation ; aucun nettoyage global ou reprise automatique
  n'est ajouté. Aucun résultat de performance Android ou de RAM maximale.
  Le coût des transactions par ligne est volontairement conservateur.

Test Chromium hors ligne : les 29 noms historiques (données structurelles
fictives, pas qualification métier de leurs 29 adaptateurs), puis 31 noms
étendus, avec vrais adaptateurs V4 de catalogue cartographique et mémoire
des choix, FIT fictif binaire et File GPX, clés locales présentes et absentes,
index uniques/composés/multiEntry, magasin vide, autoIncrement. Tester V1,
V2 et V3 indépendamment. Refuser interruption, clé inline incohérente
malgré archive authentifiée, modification d'une copie après relecture.
Vérifier la suppression des fixtures et l'identité octet à octet de
l'inventaire source. Aucun fichier personnel, aucune modification R29A5.
D68/D69 maintenus. Réintégration en service et qualification Android A27-09
encore ouvertes.
