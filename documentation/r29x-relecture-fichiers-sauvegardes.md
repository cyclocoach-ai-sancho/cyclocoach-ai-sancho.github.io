# R29X — contrôle des fichiers de sauvegarde sélectionnés, NON-ACTIVE

Suite A27-09, D68/D69. Protéger contre une sauvegarde créée en mémoire mais
incomplète dans Téléchargements. Ne pas confondre création, demande de
téléchargement, relecture des fichiers sélectionnés et sauvegarde externe durable.

- Export V3 avec reçu non secret, gardé seulement par l'appelant, émis avec la
  clôture après la vérification de toutes les parties et la fin du générateur
  source. Empreinte du fichier chiffré de clôture (qui lie la chaîne complète),
  nombre de volumes de données et version. Un export sans clôture ne fournit
  aucun reçu. Pas de changement des anciens formats ni de la cryptographie.
- Sélection d'un jeu complet dans n'importe quel ordre. Authentifier les
  en-têtes et leur chaîne, sans faire confiance à l'extension ou au nom.
  Déchiffrer de nouveau sur spool privé OPFS, identifier V1/V2/V3 à partir de
  la clôture authentifiée, lire chaque enregistrement et vérifier le manifeste,
  les nombres et la cohérence sémantique V4 lorsque pertinente. Retourner la
  preuve seulement après suppression du spool. Aucun candidat de restauration
  créé, aucune lecture de source opérationnelle, aucune modification aux
  données IndexedDB/localStorage. La fonction reçoit les File/Blob choisis
  explicitement ; le navigateur ne révèle pas leur lieu de stockage réel.
- Avec le reçu du nouvel export, comparer l'empreinte de la clôture et le
  nombre de volumes : le jeu complet sélectionné est celui généré. Sans reçu
  (ancien export, rechargement), confirmer seulement que le jeu sélectionné
  est complet, authentifié et valide, pas qu'il est le dernier créé.
- Une mauvaise phrase secrète, des doublons, des mélanges, une clôture
  manquante ou corrompue, un autre ensemble valide avec la même phrase et
  reçu attendu, ou une interruption ne donnent jamais de preuve positive.
- Test Chromium : télécharger réellement les volumes de fixture sur disque,
  recharger le document, sélectionner les fichiers renommés dans l'ordre
  inverse, vérifier V3 puis les anciens exports V1/V2. Tests négatifs et
  absence de nouvelle base de restauration. Le rapport n'implique pas que
  les fichiers sont présents dans Drive ni résistants à un sinistre.

Limites : le reçu n'est pas persisté par le module ; pas de récupération de
phrase perdue, accès à l'autre origine, validation Android ni restauration
opérationnelle. Le test terrain R29A5 reste inchangé. Pas de livraison ni
activation. L'intégration de cette preuve dans l'interface guidée reste à faire.
