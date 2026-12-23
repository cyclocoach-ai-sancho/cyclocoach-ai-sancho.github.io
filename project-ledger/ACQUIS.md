# CycloCoach AI — registre permanent des acquis

Dernière mise à jour : 2026-12-23 · R38W · NON-ACTIVE

Première cartographie fonctionnelle. Les preuves individuelles non relues ne sont pas déclarées validées. Toutes les réserves A27 restent ouvertes.
Index mécanique du dépôt de travail courant; références historiques ciblées R38F, catalogue historique complet à rapprocher par lots.
Cartographier par sous-fonction les anciens modules et preuves terrain non reliés, sans rejouer les essais déjà probants. Vérifier tout résultat avant attribution.

Références : [règles de reprise](../AGENTS.md) · [plan en cours](plan.json) · [index des preuves](INDEX.json) · [source canonique](acquis.json).

## Journal des décisions récentes

- 2026-12-23 — J-0051 · IMPLEMENTE — Main 23d8e1d1208303401b10b02f395f007768193c18 : 26 additions, 0 modification/suppression, manifeste identique relu; aucun fichier privé. GitHub Pages effectif non attesté. Suite : Vérifier service Pages, réception Android à l’arrêt au moment opportun, aucune livraison intermédiaire ni activation. ([documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md) ; [supplement/r38u-public-browser.mjs](../supplement/r38u-public-browser.mjs))
- 2026-12-23 — J-0052 · VALIDE — Chrome distant : URL HTTPS canonique R38U ouverte, préparation effective et 160 ressources vérifiées, CONSENTEMENT affiché, deux cases non cochées et entrée désactivée. Arrêt avant journal, aucun Android physique ni capteur. Suite : Préparer le protocole de réception et le choix des scénarios pour vendredi; aucune manipulation utilisateur maintenant, guidage réel non autorisé. ([documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md))
- 2026-12-23 — J-0053 · DECIDE — Optimiser la sortie unique vendredi sans réutiliser les essais physiques déjà prouvés : vitesse GPS fraîche et observation inertielle facultative en plus si version exacte reçue; R38U préservé en repli. Suite : Raccorder R38A au seul START durable, sans second GPS/BLE ni pente. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [native-activity/r38v/field-observation.test.mjs](../native-activity/r38v/field-observation.test.mjs) ; [native-activity/banc-r38v/motion-integration.test.mjs](../native-activity/banc-r38v/motion-integration.test.mjs) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs) ; [.github/workflows/r38v-browser-reception.yml](../.github/workflows/r38v-browser-reception.yml))
- 2026-12-23 — J-0054 · IMPLEMENTE — R38V distinct : affichage GPS à 2 s, sidecar DeviceMotion opt-in, un seul START, arrêt indépendant à pause/interruption/masquage et option fichier privé après STOP, garde et journal inchangés, cache 162 ressources. Protocole avant/pendant/après et critères par domaine. Suite : Exécuter contrôle ciblé et workflow Chromium synthétique. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [native-activity/r38v/field-observation.test.mjs](../native-activity/r38v/field-observation.test.mjs) ; [native-activity/banc-r38v/motion-integration.test.mjs](../native-activity/banc-r38v/motion-integration.test.mjs) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs) ; [.github/workflows/r38v-browser-reception.yml](../.github/workflows/r38v-browser-reception.yml))
- 2026-12-23 — J-0055 · VALIDE — 35/35 contrôles Node ciblés passés, dont 12 historiques du collecteur et 8 nouveaux. CI exacte préparée mais résultat non connu; aucun capteur physique observé ni guidage autorisé. Suite : Vérifier CI et seulement si réussite la réception Pages; conserver R38U sinon. Aucun geste utilisateur maintenant. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [native-activity/r38v/field-observation.test.mjs](../native-activity/r38v/field-observation.test.mjs) ; [native-activity/banc-r38v/motion-integration.test.mjs](../native-activity/banc-r38v/motion-integration.test.mjs) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs) ; [.github/workflows/r38v-browser-reception.yml](../.github/workflows/r38v-browser-reception.yml))
- 2026-12-23 — J-0056 · VALIDE — CI 51350509475/job 158644621642 success : 35 Node, 10 Chromium incluant vitesse fraîche/périmée et mouvement opt-in sur START/STOP réel avec événements GPS/mouvement synthétiques, export local, 162 ressources, 0 externe. Suite : Publier fichiers nouveaux seulement après fermeture exacte. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs))
- 2026-12-23 — J-0057 · IMPLEMENTE — Main 77ec47cc7e31a7aad93d6a270032d03ced71c3b6 : 15 additions exactes, 148 communes identiques, aucun retrait ni modification; manifeste relu. R38U conservé. Suite : Réception Pages et cache sans solliciter Android. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs))
- 2026-12-23 — J-0058 · VALIDE — Chrome distant : R38V HTTPS publique ouverte, 162 ressources vérifiées, CONSENTEMENT avant accès au journal ; cases non cochées, entrée désactivée. Ni matériel Android ni guidage réel. Suite : Retenir R38V candidat pour réception Android à l’arrêt vendredi, R38U en repli; préparer les ressources privées et limites avant toute demande utilisateur. ([documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [supplement/r38v-public-browser.mjs](../supplement/r38v-public-browser.mjs))
- 2026-12-23 — J-0059 · DECIDE — Demande explicite du cycliste : regrouper les deux dernières opérations avant le lien, économiser le quota, aucun essai redondant. Geler R38V plutôt que produire une autre version. Suite : Vérifier pin, ressources privées et protocole regroupé. ([documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md))
- 2026-12-23 — J-0060 · VALIDE — Manifest R38V relu main identique au local; original Antoine version 2 retrouvée et empreinte locale identique R38N; GPX et étude STOP 416 points concordants, recette relue, copies privées Library sauvegardées. CI et réception Chrome R38V réutilisées, aucun nouveau test physique. Suite : Transmettre lien test R38V et ressources facultatives; réception Android à l’arrêt lors de la disponibilité. Aucun guidage réel, ni cadence cible autorisés. ([documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md))

Historique intégral conservé dans acquis.json. Les décisions, implémentations et validations ont des statuts distincts.

Sources historiques et résultats négatifs conservés. Une preuve simulée n’est jamais une preuve physique. Aucun statut général « application prête ».

## NAV-01 — Préparation GPS et GPX original (A27-06)

- Logiciel : BANC-OK — GPX, cache et scénario fictif
- Android à l’arrêt : Réception du cache déclarée; parcours exact à vérifier
- Terrain : PARTIEL — R29A5 observation, trajet non suivi
- Intégration : PARTIEL — R38P rue de départ explicitement déclarée, 3 carrefours candidate, trace d’étude enracinée 8,501 km et liaison exacte 415 arêtes. Position précise inconnue.
- Suite : Préparer scénario depuis la rue déclarée en privé, confirmer GPS réel à l’arrêt; garder restrictions non résolues et absence de guidage. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r32k-registre-essais-terrain.md](../documentation/r32k-registre-essais-terrain.md) ; [documentation/r32j-protocole-terrain-integre.md](../documentation/r32j-protocole-terrain-integre.md) ; [h5d810/h6g3g6c453-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c453-tests.mjs) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38p-departure-declared.md](../documentation/r38p-departure-declared.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## NAV-02 — Position, cap, progression, distance restante (A27-07)

- Logiciel : BANC-OK — cap natif simulé et projection
- Android à l’arrêt : Réception de banc; acquisition physique distincte
- Terrain : PARTIEL — observation; pas de guidage validé
- Intégration : PARTIEL — R38T revue GPS raccordée au rapport STOP; fichier privé unique et contrôle explicite à l’arrêt. 15/15 tests logiciels ciblés. Réception Chromium R38T : cache hors réseau et revue STOP lecture seule vérifiés, 5 contrôles; aucune preuve physique.
- Suite : Préparer accès terrain non opérationnel et réception Android à l’arrêt; garder verrou R38H et conditions D63/D77. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r32l-cartographie-integree.md](../documentation/r32l-cartographie-integree.md) ; [documentation/r32an-cap-natif-protocole-terrain.md](../documentation/r32an-cap-natif-protocole-terrain.md) ; [documentation/r32c-qualite-essais-terrain.md](../documentation/r32c-qualite-essais-terrain.md) ; [documentation/r38m-rejeu-guidage-reel.md](../documentation/r38m-rejeu-guidage-reel.md) ; [documentation/r38p-departure-declared.md](../documentation/r38p-departure-declared.md) ; [documentation/r38s-relecture-gps-apres-stop.md](../documentation/r38s-relecture-gps-apres-stop.md) ; [documentation/r38t-integration-relecture-terrain.md](../documentation/r38t-integration-relecture-terrain.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## NAV-03 — Instructions vocales de direction et priorité (A27-07)

- Logiciel : BANC-OK — moteurs historiques; 163 contrôles ciblés regroupés R38F
- Android à l’arrêt : Écoute sur contextes fictifs; intégration physique à vérifier
- Terrain : NON VALIDÉ — R29A5 sans guidage
- Intégration : PARTIEL — R38T étude après STOP réellement raccordée à l’interface; fichier privé exact relu en simulation 5+5 intentions et 5 passages projetés. Verrou R38H inchangé. Réception Chromium R38T : cache hors réseau et revue STOP lecture seule vérifiés, 5 contrôles; aucune preuve physique.
- Suite : Préparer accès terrain non opérationnel et réception Android à l’arrêt; garder verrou R38H et conditions D63/D77. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [h5d810/h6g3g6c26-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c26-tests.mjs) ; [h5d810/h6g3g6c453-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c453-tests.mjs) ; [documentation/r38f-reprise-acquis-guidage.md](../documentation/r38f-reprise-acquis-guidage.md) ; [documentation/r32m-hydratation-locale.md](../documentation/r32m-hydratation-locale.md) ; [documentation/r38h-reprise-manoeuvres-v4.md](../documentation/r38h-reprise-manoeuvres-v4.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38m-rejeu-guidage-reel.md](../documentation/r38m-rejeu-guidage-reel.md) ; [documentation/r38n-voix-originale-rejeu.md](../documentation/r38n-voix-originale-rejeu.md) ; [documentation/r38o-banc-son-affichage.md](../documentation/r38o-banc-son-affichage.md) ; [documentation/r38p-departure-declared.md](../documentation/r38p-departure-declared.md) ; [documentation/r38q-restriction-quarantine.md](../documentation/r38q-restriction-quarantine.md) ; [documentation/r38r-manoeuvres-quarantine-study.md](../documentation/r38r-manoeuvres-quarantine-study.md) ; [documentation/r38s-relecture-gps-apres-stop.md](../documentation/r38s-relecture-gps-apres-stop.md) ; [documentation/r38t-integration-relecture-terrain.md](../documentation/r38t-integration-relecture-terrain.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## NAV-04 — Flèche, anticipation, distance, zoom et rond-points (A27-07)

- Logiciel : BANC-OK — R38H + R38L : 8/8 manœuvres intersection corroborées par GDAL/PROJ et transitions sur 2 boucles réelles, 3 ambiguïtés écartées.
- Android à l’arrêt : Non documenté pour l'assemblage actuel
- Terrain : NON VALIDÉ — instruction réelle non qualifiée
- Intégration : PARTIEL — R38T réutilise écran/prévol et port audio R38O sans second source/recorder; rapport agrégé de comparaison sans son. Réception Chromium R38T : cache hors réseau et revue STOP lecture seule vérifiés, 5 contrôles; aucune preuve physique.
- Suite : Préparer accès terrain non opérationnel et réception Android à l’arrêt; garder verrou R38H et conditions D63/D77.
- Preuves : [h5d810/h6g3g6c28-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c28-tests.mjs) ; [h5d810/h6g3g6c453-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c453-tests.mjs) ; [documentation/r38f-reprise-acquis-guidage.md](../documentation/r38f-reprise-acquis-guidage.md) ; [documentation/r32n-navigation-observation.md](../documentation/r32n-navigation-observation.md) ; [documentation/r38h-reprise-manoeuvres-v4.md](../documentation/r38h-reprise-manoeuvres-v4.md) ; [documentation/r38i-prevol-interface.md](../documentation/r38i-prevol-interface.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38m-rejeu-guidage-reel.md](../documentation/r38m-rejeu-guidage-reel.md) ; [documentation/r38o-banc-son-affichage.md](../documentation/r38o-banc-son-affichage.md) ; [documentation/r38r-manoeuvres-quarantine-study.md](../documentation/r38r-manoeuvres-quarantine-study.md) ; [documentation/r38s-relecture-gps-apres-stop.md](../documentation/r38s-relecture-gps-apres-stop.md) ; [documentation/r38t-integration-relecture-terrain.md](../documentation/r38t-integration-relecture-terrain.md)

## NAV-05 — Guidage sans Internet (A27-07)

- Logiciel : BANC-OK — cache et moteur hors ligne
- Android à l’arrêt : Cache hors connexion rapporté; guidage non prouvé
- Terrain : NON VALIDÉ — guidage intégré hors ligne
- Intégration : PARTIEL — R38O Chromium runner réel : 151 ressources, service worker réel, rechargement hors réseau et zéro appel réseau externe; pas de réception Android ni trace privée dans ce contrôle.
- Suite : Réception Android du banc exact et scénario parcours, sans conclure au guidage terrain. R38U : réception HTTPS dédiée conditionnée par CI et preuve Android à l’arrêt; D76 inchangée. Publication Git main isolée vérifiée; disponibilité effective Pages et réception Android à vérifier. R38U Chrome distant : service Pages et cache confirmés, réception Android à l’arrêt à faire. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r32k-registre-essais-terrain.md](../documentation/r32k-registre-essais-terrain.md) ; [documentation/r38f-reprise-acquis-guidage.md](../documentation/r38f-reprise-acquis-guidage.md) ; [h5d810/h6g3g6c32-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c32-tests.mjs) ; [documentation/r38h-reprise-manoeuvres-v4.md](../documentation/r38h-reprise-manoeuvres-v4.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38m-rejeu-guidage-reel.md](../documentation/r38m-rejeu-guidage-reel.md) ; [documentation/r38o-banc-son-affichage.md](../documentation/r38o-banc-son-affichage.md) ; [documentation/r38o-reception-chromium.md](../documentation/r38o-reception-chromium.md) ; [documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## NAV-06 — Écart, raccordement en ligne et retour à la trace (A27-07)

- Logiciel : BANC-OK — réponses réseau simulées, graphes fictifs
- Android à l’arrêt : Non documenté pour l'assemblage actuel
- Terrain : NON VALIDÉ — aucune réception réelle du recalcul actif
- Intégration : À INTÉGRER — restrictions et refus ambiguïtés
- Suite : Observer écart naturel si survenu; ne jamais en provoquer.
- Preuves : [h5d810/h6g3g6c31-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c31-tests.mjs) ; [h5d810/h6g3g6c453-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c453-tests.mjs) ; [documentation/r32q-raccordement-v4.md](../documentation/r32q-raccordement-v4.md)

## NAV-07 — Recalcul hors ligne et retour à la trace (A27-07)

- Logiciel : BANC-OK — 26/26 C32; reprise et restrictions simulées
- Android à l’arrêt : Non documenté pour l'assemblage actuel
- Terrain : NON VALIDÉ — raccordement réel
- Intégration : À INTÉGRER — graphe local et transitions admissibles
- Suite : Réutiliser les moteurs; si aucun écart naturel, NON OBSERVÉ.
- Preuves : [h5d810/h6g3g6c32-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c32-tests.mjs) ; [h5d810/h6g3g6c453-tests.mjs](https://github.com/sancho-svg/cyclocoach-test/blob/c0c46fa4a9dd3cc8498b24d885c6a62827173ea0/h5d810/h6g3g6c453-tests.mjs) ; [documentation/r32q-raccordement-v4.md](../documentation/r32q-raccordement-v4.md) ; [documentation/r38f-reprise-acquis-guidage.md](../documentation/r38f-reprise-acquis-guidage.md)

## NAV-08 — Quatre configurations et parcours généré / importé (A27-06)

- Logiciel : BANC-OK — quatre modes simulés
- Android à l’arrêt : Réception R32AE à l'arrêt avec fixtures, pas GPS/BLE physiques
- Terrain : NON VALIDÉ — quatre modes réels
- Intégration : PARTIEL — R38T option facultative au rapport STOP, lecture mémoire et bail, pas de remplacement de rapport ni liaison automatique au parcours. Réception Chromium R38T : cache hors réseau et revue STOP lecture seule vérifiés, 5 contrôles; aucune preuve physique.
- Suite : Préparer accès terrain non opérationnel et réception Android à l’arrêt; garder verrou R38H et conditions D63/D77.
- Preuves : [documentation/r32o2-quatre-configurations.md](../documentation/r32o2-quatre-configurations.md) ; [documentation/r32aa-ecran-preparation-quatre-configurations.md](../documentation/r32aa-ecran-preparation-quatre-configurations.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md) ; [documentation/r38s-relecture-gps-apres-stop.md](../documentation/r38s-relecture-gps-apres-stop.md) ; [documentation/r38t-integration-relecture-terrain.md](../documentation/r38t-integration-relecture-terrain.md)

## MAP-01 — Graphe V4, routes admissibles et restrictions orientées (A27-02)

- Logiciel : BANC-OK — reconstitution V4 réelle R38L : 7 fenêtres, 17 746 arcs, 20 restrictions compilées, 22 non résolues; source départementale incomplète.
- Android à l’arrêt : Non documenté
- Terrain : NON VALIDÉ — couverture réelle et manœuvres
- Intégration : PARTIEL — R38R certificat descriptif : toutes géométries de voies membres des six relations conservées, aucune arête membre dans graphe/trace. Aucune résolution réglementaire, R38H toujours refusé.
- Suite : Conserver restrictions et source; utiliser preuves pour évaluer portée du verrou, jamais pour relabelliser comme résolu.
- Preuves : [documentation/r29m-profil-routier-v4.md](../documentation/r29m-profil-routier-v4.md) ; [documentation/r29g-restrictions-transitions-source.md](../documentation/r29g-restrictions-transitions-source.md) ; [documentation/r32q-raccordement-v4.md](../documentation/r32q-raccordement-v4.md) ; [documentation/r38h-reprise-manoeuvres-v4.md](../documentation/r38h-reprise-manoeuvres-v4.md) ; [documentation/r38i-prevol-interface.md](../documentation/r38i-prevol-interface.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38p-departure-declared.md](../documentation/r38p-departure-declared.md) ; [documentation/r38q-restriction-quarantine.md](../documentation/r38q-restriction-quarantine.md) ; [documentation/r38r-manoeuvres-quarantine-study.md](../documentation/r38r-manoeuvres-quarantine-study.md)

## MAP-02 — Génération de boucles et carte préparée (A27-02)

- Logiciel : BANC-OK — générateur V4 réutilisé sur source réelle : une boucle de 20,623 km et deux boucles courtes de 5,965/5,775 km candidates.
- Android à l’arrêt : Préparation de boucle déclarée, cache vérifié
- Terrain : PARTIEL — R29A5 trajet choisi non suivi
- Intégration : PARTIEL — R38Q six nouvelles boucles de départ sur graphe réduit; seule une enveloppe entièrement couverte (8,118 km, 3 restrictions non résolues). Aucun guidage autorisé.
- Suite : Vérifier une solution admissible et réception GPS à l’arrêt; observation enrichie si refus maintenu.
- Preuves : [documentation/r29o-boucles-v4.md](../documentation/r29o-boucles-v4.md) ; [documentation/r29r-recherche-boucles-depart-v4.md](../documentation/r29r-recherche-boucles-depart-v4.md) ; [documentation/r29a5-test-multi-controles.md](../documentation/r29a5-test-multi-controles.md) ; [documentation/r38l-source-v4-reelle.md](../documentation/r38l-source-v4-reelle.md) ; [documentation/r38p-departure-declared.md](../documentation/r38p-departure-declared.md) ; [documentation/r38q-restriction-quarantine.md](../documentation/r38q-restriction-quarantine.md)

## BLE-01 — FC directe Polar, mesure fraîche et affichage (A27-07)

- Logiciel : BANC-OK — chaîne lecteur/affichage avec trames fictives
- Android à l’arrêt : OBSERVÉ — reconnaissance physique déclarée, versions historiques
- Terrain : OBSERVÉ — capteur reçu sur anciens essais; R29A5 chiffres absents
- Intégration : À INTÉGRER — écran et source directe unique
- Suite : Banc candidat R38K assemblé avec une source et un verrou; réception Android à l’arrêt à vérifier. Aucun flux sportif Dura validé.
- Preuves : [documentation/r32k-registre-essais-terrain.md](../documentation/r32k-registre-essais-terrain.md) ; [documentation/r32c-qualite-essais-terrain.md](../documentation/r32c-qualite-essais-terrain.md) ; [documentation/r38e-preparation-dura-repli-guide.md](../documentation/r38e-preparation-dura-repli-guide.md) ; [documentation/r38j-raccord-prevol-audio.md](../documentation/r38j-raccord-prevol-audio.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md)

## BLE-02 — Cadence directe Wahoo, mesure fraîche et affichage (A27-07)

- Logiciel : BANC-OK — chaîne lecteur/affichage avec trames fictives
- Android à l’arrêt : OBSERVÉ — reconnaissance physique déclarée; attente de tours
- Terrain : OBSERVÉ — capteur reçu sur anciens essais; R29A5 chiffres absents
- Intégration : À INTÉGRER — pas de faux zéro, écrans simultanés
- Suite : Banc candidat R38K assemblé avec une source et un verrou; réception Android à l’arrêt à vérifier. Aucun flux sportif Dura validé.
- Preuves : [documentation/r32k-registre-essais-terrain.md](../documentation/r32k-registre-essais-terrain.md) ; [documentation/r32c-qualite-essais-terrain.md](../documentation/r32c-qualite-essais-terrain.md) ; [documentation/r38e-preparation-dura-repli-guide.md](../documentation/r38e-preparation-dura-repli-guide.md) ; [documentation/r38j-raccord-prevol-audio.md](../documentation/r38j-raccord-prevol-audio.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md)

## DUR-01 — Connexion Dura et transport BLE (D77)

- Logiciel : BANC-OK — diagnostic passif
- Android à l’arrêt : OBSERVÉ — GATT, trois abonnements, 2 notifications /45 s
- Terrain : NON OBSERVÉ — pas de lien expérimental en circulation
- Intégration : NON QUALIFIÉ — métadonnées seulement
- Suite : Banc candidat R38K assemblé avec une source et un verrou; réception Android à l’arrêt à vérifier. Aucun flux sportif Dura validé.
- Preuves : [documentation/r34-dura-physical-test.md](../documentation/r34-dura-physical-test.md) ; [documentation/r34-dura-passive-listener.md](../documentation/r34-dura-passive-listener.md) ; [documentation/r38e-preparation-dura-repli-guide.md](../documentation/r38e-preparation-dura-repli-guide.md) ; [documentation/r38i-prevol-interface.md](../documentation/r38i-prevol-interface.md) ; [documentation/r38j-raccord-prevol-audio.md](../documentation/r38j-raccord-prevol-audio.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md)

## DUR-02 — Télémétrie de tous champs écran Dura, live (D77)

- Logiciel : BANC-OK — fournisseurs fictifs; données Dura réelles absentes
- Android à l’arrêt : ÉCHEC PARTIEL — aucun champ sportif décodé ou qualifié
- Terrain : NON VALIDÉ
- Intégration : NON QUALIFIÉ
- Suite : Interface documentée et consentement nécessaires; préserver repli direct.
- Preuves : [documentation/r34-dura-protocol-request.md](../documentation/r34-dura-protocol-request.md) ; [documentation/r35-live-data-plan.md](../documentation/r35-live-data-plan.md) ; [documentation/r35-common-consumer-study.md](../documentation/r35-common-consumer-study.md)

## FIT-01 — Analyse FIT originale après sortie, 12 rubriques (A27-04)

- Logiciel : BANC-OK — analyse et rejeu réel de FIT historiques
- Android à l’arrêt : Import et analyse historiques; pas de live
- Terrain : Sans objet pour calcul après STOP ; fichiers réels historiques
- Intégration : À INTÉGRER — rapprochement d'identité + rapport
- Suite : Acquis du journal d’essai, namespace et opérations FIT préservés par copie exacte; réception du candidat à vérifier sans restauration courante.
- Preuves : [documentation/r32w-analyse-coach-rapprochement-fit.md](../documentation/r32w-analyse-coach-rapprochement-fit.md) ; [documentation/r35-post-ride-review.md](../documentation/r35-post-ride-review.md) ; [documentation/r37-live-fallback-research.md](../documentation/r37-live-fallback-research.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md)

## FIT-02 — Recalcul vitesse, distance, temps, FC, cadence, D+ (A27-04)

- Logiciel : REJEU RÉEL — R37A ; D+ encore insuffisant
- Android à l’arrêt : Non validé en direct sur téléphone pour tous les champs
- Terrain : NON VALIDÉ — comparaison téléphone/FIT pendant sortie
- Intégration : À INTÉGRER — données fiables et horodatages
- Suite : Comparer au FIT après STOP; pas de valeur périmée. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu.
- Preuves : [documentation/r37-live-fallback-research.md](../documentation/r37-live-fallback-research.md) ; [documentation/r35-field-review-study.md](../documentation/r35-field-review-study.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md)

## SLP-01 — Profil altitude, MNT, IGN et FIT historiques (A27-01)

- Logiciel : PARTIEL — couverture et accord encore insuffisants
- Android à l’arrêt : Non documenté pour une qualification physique
- Terrain : NON QUALIFIÉ — aucune pente de référence vérifiée
- Intégration : NON QUALIFIÉ — D63
- Suite : Réutiliser profils; ne pas autoriser cadence sur pente incertaine.
- Preuves : [documentation/r36c-sequential-profile-study.md](../documentation/r36c-sequential-profile-study.md) ; [documentation/r37-recorded-profile-and-static-study.md](../documentation/r37-recorded-profile-and-static-study.md) ; [documentation/r35-route-profile-readiness.md](../documentation/r35-route-profile-readiness.md)

## SLP-02 — Pente instantanée / inertielle et étalonnage statique (A27-01)

- Logiciel : PARTIEL — filtres et protocoles fictifs; latence/couverture insuffisantes
- Android à l’arrêt : Non qualifié — aucune mesure de référence complète
- Terrain : NON VALIDÉ — 24 sites/144 lectures et dynamique
- Intégration : NON QUALIFIÉ — D63
- Suite : Pas de nouvelle sortie imposée, qualification physique avant consigne. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r31f-protocoles-terrain.md](../documentation/r31f-protocoles-terrain.md) ; [documentation/r33k-sensibilite-latence-pente.md](../documentation/r33k-sensibilite-latence-pente.md) ; [documentation/r37-static-capture-and-reference-study.md](../documentation/r37-static-capture-and-reference-study.md) ; [documentation/r38a-preparation-terrain.md](../documentation/r38a-preparation-terrain.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## SLP-03 — Huit classes, mode ascension et cadence conditionnée (A27-01)

- Logiciel : BANC-OK pour règles descriptives; sources non qualifiées
- Android à l’arrêt : Non documenté pour l'assemblage actuel
- Terrain : NON VALIDÉ — cible réelle
- Intégration : NON QUALIFIÉ — D63
- Suite : Retenir huit classes, objectif/phase, plafond mécanique et silence si incertain.
- Preuves : [documentation/r32o-profil-ascension.md](../documentation/r32o-profil-ascension.md) ; [documentation/r32o1-seuils-analyse-pentes.md](../documentation/r32o1-seuils-analyse-pentes.md) ; [documentation/r33a-stabilite-pente-gel-terrain.md](../documentation/r33a-stabilite-pente-gel-terrain.md)

## VOC-01 — Rappel hydratation, voix locale, priorité, bip (A27-07)

- Logiciel : BANC-OK — scènes fictives, temporisation et bip
- Android à l’arrêt : Écoutes en intérieur; réception précise sur version actuelle à faire
- Terrain : PARTIEL — bips rapportés; voix intégrée non validée
- Intégration : PARTIEL — R38O Chromium Web Audio réel avec Hydratation synthétique, bandeau visible et valeurs synthétiques conservées; vrai fichier original vérifié séparément en rejeu factice.
- Suite : Réception locale du vrai fichier sur téléphone et audition à l’arrêt. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r32m-hydratation-locale.md](../documentation/r32m-hydratation-locale.md) ; [documentation/r38b-voix-terrain.md](../documentation/r38b-voix-terrain.md) ; [documentation/r38d-bip-visibilite-non-regression.md](../documentation/r38d-bip-visibilite-non-regression.md) ; [documentation/r38j-raccord-prevol-audio.md](../documentation/r38j-raccord-prevol-audio.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md) ; [documentation/r38m-rejeu-guidage-reel.md](../documentation/r38m-rejeu-guidage-reel.md) ; [documentation/r38n-voix-originale-rejeu.md](../documentation/r38n-voix-originale-rejeu.md) ; [documentation/r38o-banc-son-affichage.md](../documentation/r38o-banc-son-affichage.md) ; [documentation/r38o-reception-chromium.md](../documentation/r38o-reception-chromium.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## UX-01 — Écran allumé, chiffres, contraste, bouton suivant, arrêt (A27-10)

- Logiciel : BANC-OK — scénarios et machine d'états
- Android à l’arrêt : PARTIEL — anciennes difficultés bouton/écran déclarées
- Terrain : PARTIEL — lisibilité et présence capteurs à revoir
- Intégration : PARTIEL — R38O Chromium réel mobile simulé : une action principale, valeurs absentes tirets, bandeau visible gras avec chiffres synthétiques FC/cadence conservés.
- Suite : Réception Android et retours de lecture du cycliste; maintien des valeurs physiques à éprouver. R38U : réception HTTPS dédiée conditionnée par CI et preuve Android à l’arrêt; D76 inchangée. Publication Git main isolée vérifiée; disponibilité effective Pages et réception Android à vérifier. R38U Chrome distant : service Pages et cache confirmés, réception Android à l’arrêt à faire. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r32l-cartographie-integree.md](../documentation/r32l-cartographie-integree.md) ; [documentation/r32c-qualite-essais-terrain.md](../documentation/r32c-qualite-essais-terrain.md) ; [documentation/r38d-bip-visibilite-non-regression.md](../documentation/r38d-bip-visibilite-non-regression.md) ; [documentation/r38e-preparation-dura-repli-guide.md](../documentation/r38e-preparation-dura-repli-guide.md) ; [documentation/r38i-prevol-interface.md](../documentation/r38i-prevol-interface.md) ; [documentation/r38j-raccord-prevol-audio.md](../documentation/r38j-raccord-prevol-audio.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md) ; [documentation/r38n-voix-originale-rejeu.md](../documentation/r38n-voix-originale-rejeu.md) ; [documentation/r38o-banc-son-affichage.md](../documentation/r38o-banc-son-affichage.md) ; [documentation/r38o-reception-chromium.md](../documentation/r38o-reception-chromium.md) ; [documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

## UX-02 — Autonomie, longues sorties, maintien écran (A27-10)

- Logiciel : BANC-OK — scénario long simulé; pas une autonomie mesurée
- Android à l’arrêt : Maintien écran à confirmer sur version intégrée
- Terrain : PARTIEL — relevés batterie; endurance non validée
- Intégration : À INTÉGRER — énergie et stabilité
- Suite : Écran allumé prioritaire, aucune durée ou coupure forcée. R38V : intégrer au protocole vendredi uniquement si réception exacte vérifiée; sinon R38U et non observé. R38V : candidat publié et cache Chrome distant vérifié; preuve matérielle distincte, R38U maintenu.
- Preuves : [documentation/r29a5-test-multi-controles.md](../documentation/r29a5-test-multi-controles.md) ; [documentation/vigilance-apres-R28W.md](../documentation/vigilance-apres-R28W.md) ; [documentation/r32j-protocole-terrain-integre.md](../documentation/r32j-protocole-terrain-integre.md) ; [documentation/r38v-protocole-vendredi-observation.md](../documentation/r38v-protocole-vendredi-observation.md)

## COA-01 — Personnalisation, charge, forme, fatigue, récupération (A27-04)

- Logiciel : BANC — tests identifiés, portée à consolider
- Android à l’arrêt : Non documenté pour ce registre initial
- Terrain : NON VALIDÉ — prescription réelle
- Intégration : À RE-CARTOGRAPHIER — pas de prescription automatique
- Suite : Reprendre preuves historiques et geler critères.
- Preuves : [history-progress/view.test.mjs](../history-progress/view.test.mjs) ; [coach-planning-context/view.test.mjs](../coach-planning-context/view.test.mjs) ; [coach-training-terrain/view.test.mjs](../coach-training-terrain/view.test.mjs)

## COA-02 — Mémoire et diversité des propositions (A27-03)

- Logiciel : BANC — code/tests inventoriés, acceptation à consolider
- Android à l’arrêt : Non documenté
- Terrain : NON VALIDÉ — diversité réelle
- Intégration : À RE-CARTOGRAPHIER
- Suite : Vérifier historique des proposés/retenus/roulés et comparaison.
- Preuves : [documentation/r29u-memoire-propositions-v4.md](../documentation/r29u-memoire-propositions-v4.md) ; [coach-route-memory/view.test.mjs](../coach-route-memory/view.test.mjs)

## COA-03 — Comparaisons parcours différents, historique, courbes (A27-04)

- Logiciel : BANC — tests identifiés; résultats physiques distincts
- Android à l’arrêt : Non documenté pour cette édition
- Terrain : Sans objet pour analyse de fichiers après sortie
- Intégration : À RE-CARTOGRAPHIER
- Suite : Conserver comparaison selon caractéristiques pertinentes, pas trajet identique obligatoire.
- Preuves : [history-comparisons-r23f2/view.test.mjs](../history-comparisons-r23f2/view.test.mjs) ; [history-progress/view.test.mjs](../history-progress/view.test.mjs) ; [history-slopes/slopes-v2.test.mjs](../history-slopes/slopes-v2.test.mjs) ; [climb-comparisons/view.test.mjs](../climb-comparisons/view.test.mjs)

## MET-01 — Météo prévue, passage et vent relatif (A27-05)

- Logiciel : BANC — source/test identifié; couverture à consolider
- Android à l’arrêt : Non documenté
- Terrain : NON VALIDÉ — comparaison météo vécue
- Intégration : À RE-CARTOGRAPHIER
- Suite : Conserver consentement réseau, fraîcheur et repli.
- Preuves : [coach-route-forecast/view.test.mjs](../coach-route-forecast/view.test.mjs) ; [documentation/r32k-registre-essais-terrain.md](../documentation/r32k-registre-essais-terrain.md)

## STO-01 — Reprise, journal, arrêt brutal et persistance (A27-08)

- Logiciel : BANC-OK — reprise et relecture simulées
- Android à l’arrêt : PARTIEL — contrôles sur téléphone; journal réel à revoir
- Terrain : NON VALIDÉ — reprise intégrée sur incident naturel
- Intégration : À INTÉGRER — STOP, journal, aucun double writer
- Suite : Acquis du journal d’essai, namespace et opérations FIT préservés par copie exacte; réception du candidat à vérifier sans restauration courante. R38U : réception HTTPS dédiée conditionnée par CI et preuve Android à l’arrêt; D76 inchangée. Publication Git main isolée vérifiée; disponibilité effective Pages et réception Android à vérifier. R38U Chrome distant : service Pages et cache confirmés, réception Android à l’arrêt à faire.
- Preuves : [documentation/r30d-arret-brutal-reprise.md](../documentation/r30d-arret-brutal-reprise.md) ; [documentation/r32an-cap-natif-protocole-terrain.md](../documentation/r32an-cap-natif-protocole-terrain.md) ; [documentation/r32aq-ecran-revue-terrain.md](../documentation/r32aq-ecran-revue-terrain.md) ; [documentation/r38k-banc-candidat-local.md](../documentation/r38k-banc-candidat-local.md) ; [documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md)

## STO-02 — Export, sauvegarde, relecture isolée et fraîcheur (A27-09)

- Logiciel : BANC-OK — export et relecture isolée
- Android à l’arrêt : OBSERVÉ — R31G2 succès rapporté, 9 enregistrements/7 bases
- Terrain : Sans objet pour restauration isolée
- Intégration : PARTIEL — jamais restauration réelle sur installation courante
- Suite : Préserver copie externe, fraîcheur et secret; D75.
- Preuves : [documentation/r31g3-retour-android.md](../documentation/r31g3-retour-android.md) ; [documentation/r34-backup-freshness-bound.md](../documentation/r34-backup-freshness-bound.md) ; [documentation/r32ah-sauvegardes-habituelles-terrain.md](../documentation/r32ah-sauvegardes-habituelles-terrain.md)

## STO-03 — Origine finale, installation PWA et migration (A27-08)

- Logiciel : BANC-OK — études isolées, origine contrôlée
- Android à l’arrêt : PARTIEL — PWA et origine de test, pas migration définitive
- Terrain : Sans objet
- Intégration : NON ACTIF — D75/D76
- Suite : Aucun remplacement avant accord et validation; sauvegarde réversible. R38U : réception HTTPS dédiée conditionnée par CI et preuve Android à l’arrêt; D76 inchangée. Publication Git main isolée vérifiée; disponibilité effective Pages et réception Android à vérifier. R38U Chrome distant : service Pages et cache confirmés, réception Android à l’arrêt à faire. R38W : lien unique R38V retenu, fichiers privés facultatifs, réception réelle à l’arrêt avant START.
- Preuves : [documentation/r33e-migration-telephone-unique.md](../documentation/r33e-migration-telephone-unique.md) ; [documentation/r33h-installation-pwa.md](../documentation/r33h-installation-pwa.md) ; [README.md](../README.md) ; [documentation/r38u-ouverture-test-dedie.md](../documentation/r38u-ouverture-test-dedie.md) ; [documentation/r38w-gel-protocole-vendredi.md](../documentation/r38w-gel-protocole-vendredi.md)

