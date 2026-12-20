# R29Y — interface guidée de sauvegarde et vérification, NON-ACTIVE

Banc isolé sous `origin-backup/banc-r29y/index.html`. D68/D69 maintenus.
Aucun changement des pages anciennes, du test terrain ou des données en service.

- Préparation explicite en ligne des seules ressources publiques statiques.
  Contrôleur de service worker propre à la portée du banc, cache versionné
  par empreinte, vérification de toutes les ressources avant utilisation.
  Pas de requête distante pour la sauvegarde, le secret ou le contrôle. Si la page reste chargeable mais le cache est incomplet, une réparation explicite en ligne reconstruira uniquement ce cache.
- Menu : création V3 ou vérification d'un jeu existant (V1–V3). Inventaire
  préalable des bases et clés présentes sur cette origine. Refus si aucune
  donnée ou source apparentée non qualifiée. Confirmation de fermeture des
  autres onglets, double saisie, avertissement sur la perte irréversible de
  la phrase. Champs effacés immédiatement après lecture ; secret non
  stocké par le banc (le gestionnaire de mots de passe du navigateur demeure
  hors de contrôle). La fermeture déclarée n'est pas une preuve d'atomicité.
- Un seul bouton principal actif ; les longues opérations le grisent.
  Interrompre reste disponible comme commande de sécurité. Chaque volume
  est créé et relu, puis téléchargé par un geste explicite. Pas de preuve
  au seul clic de téléchargement, ni avant la clôture. L'interruption
  invalide le processus ; recommencer, ne pas mélanger les fichiers.
- Après demande de téléchargement de la clôture, sélectionner tous les
  fichiers puis ressaisir la phrase. Contrôle R29X (ordre authentifié,
  déchiffrement, structure, nettoyage). Le reçu en mémoire établit
  l'identité exacte avec le jeu créé. Après rechargement, la vérification
  indépendante conserve la distinction : jeu valide, dernier export non
  prouvé. Les erreurs restent réessayables sans nouvelle sauvegarde.
- Interface mobile lisible, aucun logo tiers ni image nécessaire. Un
  cache non vérifié bloque l'usage; les ressources de navigateur peuvent
  être purgées. Ni le fichier choisi ni le reçu ne prouvent son emplacement
  dans Drive ou sa résistance à une perte du téléphone.

Banc Chromium fictif : préparation, rechargement sans réseau, double
saisie refusée puis corrigée, trois téléchargements réellement enregistrés,
clôture absente et phrase fausse refusées puis jeu exact récupéré, sélection
indépendante après rechargement, interruption sans clôture, effacement des
champs, aucun candidat créé, aucun trafic extérieur, largeur 360 px,
spool nettoyé et réparation explicite du cache après éviction d’une ressource. Valeurs synthétiques exclusivement.

Ouvert : intégration de la restauration isolée guidée et qualification
Android sur données personnelles. Ce banc ne réhydrate aucune base
opérationnelle. A27-09 reste ouvert. Aucune action sur le téléphone pour
cette étape.

Correction R29Y1 : après refus, la nouvelle vérification change d’état synchroniquement et masque les champs avant le premier await ; la saisie suivante ne peut pas être effacée par la tentative précédente.
