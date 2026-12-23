# R38N — Bibliothèque Antoine originale et port directionnel, NON-ACTIVE

## Objet et preuve
Réutilisation du fichier privé déjà approuvé `CycloCoach-Antoine-152-annonces.ccvoice`
(version Library 2, 39 253 014 octets), sans le régénérer, le modifier ou
publier ses octets. SHA-256 exacte :
`498ad7da3189cb8243b2e20dd6358cb8f12a30a1db50864031b9839bae28a693`.
Le vérificateur de format CCVOICE1 déjà présent contrôle toutes les entrées,
textes, offsets, empreintes et WAV : **152/152**. R38N ne sélectionne que les
56 annonces de direction ordinaire/bifurcation et Hydratation. Les 57
fichiers PCM sélectionnables contiennent un signal non nul, durées
1,123–2,871 s, crêtes absolues 0,529–0,724 pleine échelle,
RMS 0,068–0,090. Cela ne prouve ni contenu acoustique correct, ni audibilité.

La bibliothèque est privée : lecture locale avec accord explicite, à partir
du fichier original ou du complément privé R22Q via lecture seule, empreinte
et conteneur vérifiés. Aucune base nouvelle, copie réseau, synthèse vocale,
publication du fichier ou modification de R32M. La présence effective
sur le téléphone n'est pas mesurée dans ce tour.

## Raccordement ciblé
`native-activity/r38n/directional-voice.mjs` produit un ticket de mémoire
opaque uniquement après contrôle de la bibliothèque approuvée. Le port
`study-audio-guide.mjs` dérive du R38D sans modifier R38D/J/K :
un seul AudioContext et un seul créneau de voix dans chaque rejeu,
bibliothèque exacte limitée aux annonces du scénario, durée réelle PCM
vérifiée avant demande. Les programmes sonores R38D sont conservés :
bip 140 ms, démarrage du clip à +300 ms, label grand contraste à raccorder
au bandeau existant; texte « Simulation » obligatoire. Refus de texte,
distance, identifiant, instant ou source non conformes; pas de répétition
ou reprise automatique d'annonce tardive. La direction peut annuler le
rappel d'hydratation courant; pas de recouvrement vocal, arrêt de direction
et disparition du bandeau en cas d'interruption signalée. Le port de
direction est une interface de rejeu explicite, pas une API de guidage
terrain.

Rejeu privé reproductible :
`node supplement/r38n-approved-voice-replay.mjs <bibliothèque privée> <paquets R38L>`.
Réexécution ciblée des deux traces R38L sur les 16 demandes R38M et
raccordement au catalogue de clips réels. Horloge et AudioContext factices,
durées issues des WAV réels; aucune diffusion sonore matérielle.
- 16/16 intentions de direction programmées puis terminées dans l'horloge
  simulée; 8 par fenêtre, 4 et 5 clips distincts respectivement.
- 16/16 bips avant les voix (+300 ms, durée du clip contrôlée);
  deux collisions volontaires avec Hydratation, deux annulations;
  un seul contexte simulé par fenêtre.
- Deux interruptions de direction et refus du doublon, retard, texte,
  distance, contexte masqué, ticket forgé et bibliothèque altérée.
- 14/14 contrôles ciblés (4 nouveaux, 7 R38D, 3 R32M).
  Aucun test avec navigateur ou capteurs physiques.

## Suite
L'exécutable Chromium du workspace reste absent derrière son lanceur;
pas de déclaration de rendu, cache navigateur opérationnel, résolution
physique des messages ni réception Android. Les vraies ressources vocales
sont disponibles en copie privée et correspondent à l'empreinte attendue.
Connecter le port au banc exact (sans modifier celui gelé), vérifier le
parcours, l'affichage, le cache et la réception à l'arrêt; garder la
navigation non activée jusqu'à la porte de réception. Ne pas mettre
les clips dans le dépôt. La pente, la reconnaissance Dura et le FIT
restent distincts. Aucune intervention sur téléphone ce tour.
D63/D68/D69/D74/D75/D77 inchangées. Réédition intégrale en fin de module.
