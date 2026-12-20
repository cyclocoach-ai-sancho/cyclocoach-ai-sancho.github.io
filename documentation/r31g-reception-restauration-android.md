# R31G — réception des fichiers de restauration sur Android (NON-ACTIVE)
20/12/2026. A27-09.

Retour utilisateur : R29Y JEU-VALIDE, 16 fichiers, 9 enregistrements,
7 bases, authentification indépendante ; pas de preuve du dernier export.
Copie Drive déclarée. R29Z sur Chrome en navigation privée : deux échecs
successifs, Failed to fetch puis NotReadableError (lecture de fichier).
Ni une corruption de l'archive ni une cause précise n'est démontrée.
Pas de données privées, noms ni secrets conservés dans le dépôt.

Nouveau banc indépendant `origin-backup/banc-r31g/index.html`. Aucun
changement R29Y/R29Z, formats V1–V3 ou restaurateurs historiques. Le cache
exact est contrôlé directement, sans fetch de proof.json pendant la
restauration. Les ressources et leur contrôleur doivent rester qualifiés.

Chaque sélection déclenche immédiatement une et une seule lecture
arrayBuffer de chaque référence externe, avant la phrase secrète. Vérifier
l'enveloppe (structure uniquement), limite par volume existante, SHA-256,
écrire le volume chiffré dans un dossier OPFS aléatoire privé, relire et
comparer l'empreinte. Une erreur de sélection n'est pas assimilée à une
erreur d'authentification. Déduplication strictement par empreinte ;
l'utilisateur peut ajouter/reprendre des fichiers individuellement.
Aucune confiance dans les noms ou l'ordre. Le restaurateur éprouvé
authentifie intégralement le jeu, ses chaînes et clôture, valide le
contenu et relit le candidat après suppression du spool clair. Vérifier
aussi l'intégralité des volumes chiffrés temporaires avant restauration
et supprimer seulement le dossier de réception créé par la session après
succès (ou sur action d'effacement explicite). Pas de nettoyage récursif
ou de lecture des sources opérationnelles. Si le navigateur est tué, des
fichiers chiffrés orphelins peuvent subsister ; aucune suppression globale,
et aucune déclaration de succès. Le banc n'installe ni n'active le coach.

Budget : une copie locale supplémentaire du jeu chiffré, lecture par
volume (max 32 Mio + enveloppe) mais aucune preuve de pic RAM Android ;
OPFS est obligatoire pour la réception et pour la restauration existante.
Un fournisseur peut toujours retirer ses permissions avant le premier
accès. La navigation privée est un contexte temporaire, pas une
installation persistante. L'erreur Android peut provenir aussi de
l'implémentation OPFS : la qualification réelle reste indispensable.

Banc Chromium sur données fictives : deux contextes séparés, refus
simulé d'une référence de fichier puis sélection de rattrapage, un seul
accès externe par référence, doublons identiques ignorés, suppression des
fichiers de sélection fictifs avant restauration, refus de phrase
incorrecte et de confirmation absente, relecture exacte hors ligne,
nettoyage des deux espaces temporaires et sources inchangées.
D68/D69 maintenus, aucune activation et A27-09 non clôturée à ce stade.
