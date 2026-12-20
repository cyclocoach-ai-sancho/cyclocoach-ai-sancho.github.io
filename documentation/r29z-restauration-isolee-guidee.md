# R29Z — restauration guidée vers une copie isolée (NON-ACTIVE)

Banc `origin-backup/banc-r29z/index.html`, indépendant de R29Y1.
Préserve l'export V3, la double saisie, le reçu éphémère, la vérification
des fichiers V1/V2/V3, le contrôle du cache et sa réparation. D68/D69.

Nouvelle opération : sélectionner tous les volumes dans n'importe quel ordre,
ressaisir la phrase et confirmer séparément la création d'une copie isolée.
L'ordre et le format sont déterminés par les en-têtes et la clôture
authentifiés, jamais par les noms. Le premier passage vérifie la chaîne et
identifie le format ; le restaurateur dédié revalide l'archive, contrôle
chaque enregistrement et les métadonnées, écrit dans sa propre base
de candidats, relit la copie et contrôle les bytes après suppression du
spool OPFS. Aucun restaurateur ancien modifié. Coût supplémentaire de
déchiffrement pour la sélection automatique ; performance et RAM Android
non qualifiées. Aucune écriture dans les bases opérationnelles.

Catalogue commun des candidats V1/V2/V3 : ne lit que les états et
les comptages, pas les valeurs privées. Si une copie est incomplète,
sélection explicite de la version et de l'identifiant, puis confirmation
séparée pour effacer uniquement ce candidat via le verrou et la vérification
du statut existants. Les copies VERIFIED ou REVIEW ne sont pas proposées
à la suppression ; aucune suppression automatique. Une tentative
interrompue ne devient pas une copie vérifiée par le seul comptage.
Les copies sont locales et ne remplacent pas la sauvegarde externe chiffrée.

Banc Chromium sur données fictives : ancien export V1, V2, V3, création
d'une interruption au premier enregistrement en staging, vérification hors
ligne de l'interface, refus sans consentement et phrase erronée, restauration
des trois formats avec fichiers renommés et ordre inversé. Confirmation
de suppression ciblée obligatoire, protection de trois copies vérifiées,
comparaison exacte des données source et des cinq clés locales via snapshot
V3, contrôle du spool, conservation export/vérification et absence de trafic
extérieur. Aucun fichier réel ni activation. Le catalogue est initialement
une liste simple ; pagination pour très grands nombres de candidats non
qualifiée.

La réintégration opérationnelle consensuelle, la validation personnelle
Android et les autres origines restent ouvertes (A27-09). Le test terrain
R29A5 est inchangé. Pas de livraison intermédiaire.
