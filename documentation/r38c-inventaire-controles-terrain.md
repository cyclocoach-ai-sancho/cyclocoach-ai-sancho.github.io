# R38C — Inventaire transversal pour maximiser une sortie réelle (NON-ACTIVE)
Références : audit courant R37 V3.38/V0.47 (A27-01 à 10 toutes ouvertes), arbre R37 vérifié 1651 chemins, R32AR/R32AK/R32AN/R32AQ, R34G, R35H, R37F/G, R38A/B. La branche d'étude R38A/B ajoute 5 chemins à R37, zéro retrait, main identique au commit précédemment vérifié. 1320 tests globaux à R37; il ne s'agit pas de 1320 tests physiques. D63/D68/D69/D74/D75/D76/D77 restent inchangées. Aucun nouveau départ requis pour ce bilan, ni installation, migration ou remplacement. Toute preuve de terrain doit être attribuée à sa version, sa source et son mode exacts.

## Matrice de réception : une seule activité, un seul propriétaire GPS/BLE
Légende : S = socle R32AN/AQ, logiciel existant à recevoir physiquement; C = conditionnel à la disponibilité de ressources/capteurs/mode et à la réception du banc intégré; I = ajout à intégrer/retester avant le terrain; P = après STOP, pas de geste en circulation. Les critères historiques R32J/R31F restent à leur périmètre et leurs dénominateurs; une courte sortie n'est pas une validation d'endurance. Aucun statut logiciel n'est promu par ce document.

| N° | Domaine / origine | Observation concrète / preuve recherchée | Statut |
|---|---|---|---|
| 01 | R32AJ/AN cache | ouverture correcte, cache complet et accès hors connexion vérifiés à l'arrêt; un seul banc | S |
| 02 | préparation Android | autorisations, GPS précis si disponible, BLE, volume et écran; pas de nouveau jumelage forcé | S |
| 03 | R32T GPS | premier fix recevable, délai disponible, couverture, précision, plus longue interruption, trous/rejets; altitude GPS distincte | S |
| 04 | R32T/R35E Polar H10 | première FC réelle, stabilité et valeurs manquantes, affichage; pas de message cardio | S |
| 05 | R32T/R35E Wahoo | première cadence avec pédalage normal, valeurs observées, silence si manque, zéro et roue libre distingués si preuve disponible | S |
| 06 | BLE coexistence | app avant Dura, fonctionnement simultané sans modifier association; observer pertes/reconnexions naturelles, ne pas les provoquer | S |
| 07 | R32R/T journal | START, durée observation, pauses naturelles, écran non masqué, STOP durable, données manquantes explicites | S |
| 08 | R32V/R35D vitesse | GPS vitesse instantanée fraîche à afficher avec source si ajout vérifié; comparaison au Dura après STOP; pas de valeur vieillie | I |
| 09 | R35D/R37A compteurs | temps total/enregistrement/roulage, distance partielle et moyennes/max séparés selon définitions; affichage live seulement si intégré | I |
| 10 | R32L/AN position | point GPS, cap natif ou estimé, repli nord; stabilité, cohérence visuelle; sans trajet fond routier non garanti | S |
| 11 | R32L plein écran | zoom/recentrage/plein écran et portrait/paysage uniquement à l'arrêt, choix avant départ, lisibilité réelle | S |
| 12 | R32AN route | trace GPX exacte et sens, carte seulement si paquet/cartographie précisément appariés; projection descriptive et distance restante | C |
| 13 | R32N/O événements route | passages, progression, ascensions candidates, arrivée ou écart/retour naturel seulement; pas de détour provoqué ni instruction | C |
| 14 | R32V/Z/R37B/C profil | altitude GPX/MNT provenance séparée, couverture/hétérogénéité; comparaison descriptive, pas vérité chaussée | C/P |
| 15 | R38A inertie | collecteur même page, source unique, fixation déclarée, fréquence et trous, vibrations/accélérations candidates, qualité temporelle; aucun grade live | I |
| 16 | R32M/AM/AN bips | test à l'arrêt, bips étapes facultatives, audition déclarée; aucun ordre de s'arrêter en route | S |
| 17 | R32M voix Antoine | pack local exact vérifié, preview et confirmation à l'arrêt; rappel 600s mouvement corroboré hors réseau, demandes/fins/refus/absence de créneau | S/C |
| 18 | R38B timing audio | délais logiciels (échéance→demande→fin) et interruptions, pas de précision acoustique ni preuve d'audibilité automatique, port audio unique | I |
| 19 | R32AM/R38B ergonomie sonore | clarté, volume, vent/bruit, chevauchement perçu; souvenir libre après STOP, pas de manipulation pendant sortie | S/P |
| 20 | A27-10 ergonomie visuelle | chiffres cadence/FC, contraste, éblouissement/reflets, lisibilité de carte/cap/projection, stabilité, distraction, boutons et densité | S/P |
| 21 | A27-10 écran/énergie | maintien écran allumé, perte de verrou observée, batterie avant/après, durée et recharge déclarées, éventuelle chauffe/ralentissement ressenti | S/P |
| 22 | R32AN réseau | mode réellement choisi (hors ligne privilégié pour la voix); signaler retour réseau non voulu, aucune bascule volontaire en circulation | S |
| 23 | R32AR sécurité Dura | enregistrement normal Dura préservé; pas de navigation Dura, écoute propriétaire, HCI ou essai réappairage; pas de commande | S |
| 24 | R32AQ rapport | copie du bilan temporaire après STOP avant fermeture; relecture journal/tête/rapport exacts, pertes/absences et cohérence | P |
| 25 | R32AG/AH/AQ CCFT | export manuel séparé et relecture sans restauration; V6 habituel et historique sportif intacts | P |
| 26 | R32W/R34G/R35H FIT | téléchargement/export volontaire FIT Dura normal après sortie; concordance originale avant comparaisons, aucun doublon ni fusion | P |
| 27 | R35H FC/cadence/vitesse | paires strictes temps/position, biais/écarts/couverture, âge des mesures côté téléphone, pas latence physique de capteur | P/C |
| 28 | R34G altitude GPS/FIT | biais et fenêtres >=100 m si couvertes, altitude FIT provenance déclarée, hors temps réel, pas une pente Dura qualifiée | P/C |
| 29 | R38A rapport inertiel | rapport agrégé uniquement sur consentement à l'arrêt, ancre UTC candidate, alignement, vitesse/instabilités; aucune pente certifiée | P/I |
| 30 | R37A/COACH | analyse FIT habituelle 12 rubriques, séparée du diagnostic, comparaisons de portions, avis du cycliste; pas de prescription automatique | P/C |

## Priorités pratiques et arbitrage de mode
Avant départ, une seule courte réception à l'arrêt, puis roulage normal. Sans sélection de parcours prête : FREE-GPS, observation téléphone sans fond routier garanti et comparateurs après STOP R34G/R35H dans leur périmètre exact. Avec GPX vérifié et carte exacte, un mode FREE-GPX constitue une option pour enrichir l'observation du tracé; R32AN gelé comporte une attestation « même tracé et même sens sur mon GPS habituel » incompatible avec l'usage sans navigation Dura si comprise comme obligation de charger le parcours. Ne pas demander une attestation fausse, ni d'utiliser la navigation Dura. Pour ce mode, préparer une nouvelle copie qui lie le parcours téléphone seul, laisse le Dura en enregistrement indépendant, et étudier extension R34G/R35H en respectant comparaison d'identité/concordance/STOP. Sans cette adaptation vérifiée, choisir FREE-GPS plutôt que multiplier tests/onglets ou imposer un GPS autre. Aucun changement de mode pendant le roulage. Préparer un écran lisible, affichage de vitesse/temps/distance observables si intégré, et port audio identique. Priorité P0 collecte fiable/STOP, P1 UX, P1 altitude/inertie, P2 confort facultatif. Ne pas sacrifier l'acquisition fiable à un ajout non prêt; aucun deuxième watch GPS/BLE ou nouvelle base de production.

## Retour d'expérience express à l'arrêt (ressenti distinct de télémétrie)
Réponses facultatives : « clair/facile », « parfois difficile », « insuffisant », « non observé »; un commentaire libre seulement si utile. Questionnaire après STOP, pas de prise de notes roulante, pas de microphone, photo facultative uniquement sur demande à l'arrêt. Questions réutilisables :
1. Cadence et FC lisibles immédiatement, chiffres assez grands ? Références de vitesse/temps/distance si affichées : utiles et stables ?
2. Carte/tracé/position/cap clairs ? Contraste/reflets, orientation écran, portrait/paysage choisi.
3. Informations trop nombreuses, manque d'un champ ou emplacement gênant ?
4. Voix Antoine : tous/certains/aucun/aucun créneau; clarté, débit, volume par bruit/vent de mémoire, sans mesure instrumentale.
5. Bips : entendus, distinction de la voix ? Chevauchement perçu, répétition excessive ou silence inattendu ?
6. Démarrage, connexion, arrêt/export : facile ou obstacle réel ? Écran resté allumé ?
7. Écart ou disparition de mesure, interruption naturelle, affichage figé ? Ne pas inventer l'instant exact.
8. Batterie début/fin, recharge oui/non/inconnue, chauffe/ralentissement si ressentis; durée réelle.
9. Dura a-t-il enregistré normalement ? Aucune modification de ses réglages ou navigation exigée.
10. Ce qui a le plus gêné et l'amélioration prioritaire à faire avant la suivante.

## Hors périmètre du roulage et statut des chantiers
A27-01 pente/cadence cible : R31F 24 sites/144 lectures indépendantes à l'arrêt, pas d'inclinométrie en bord de circulation ni de détour; R37F/G préalables statiques facultatifs. Pas de prescription, consigne braquet/cadence ou annonces directionnelles réelles sans qualification, pas de fausse alerte sonore. A27-02/06/07 graphe V4 national, guidage et raccordement actif restent ouverts; projection != guidage et une seule sortie ne valide pas 4 modes, ni réseau online/offline si un seul mode réseau. A27-03/04/05 diversité, forme, météo : étude bureau/au retour, sans réseau ni entraînement imposé; vent réellement ressenti peut être déclaré. A27-08/09 pas de désinstallation/reprise provoquée, purge, restauration réelle ou migration. A27-10 écran éteint/arrière-plan séparé selon besoin, priorité écran allumé, aucune endurance extrapolée. D77 COROS direct non qualifié, en attente réponse technique; aucune répétition d'écoute incertaine le jour de la sortie. Maintien intégral des fonctions D68; pas de réédition intermédiaire D69. Inscrire les résultats effectifs et les non-observés à la clôture R38, avec prochaines actions proportionnées, pas de réussite fictive.
