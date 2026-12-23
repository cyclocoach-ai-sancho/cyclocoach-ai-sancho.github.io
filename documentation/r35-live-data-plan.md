# R35A — Dura temps réel : registre de décision et plan de découverte
23/12/2026 — OUVERT, NON-ACTIVE. Aucun déploiement, aucune donnée personnelle, aucune manipulation demandée. Base R34R (993d04ecf2244df03db25f710782911a50c65bc7) et décisions D63/D67/D68/D69/D72–D76 conservées.

## Contrat
Objectif : rendre disponibles les mesures numériques pertinentes du DURA dans le coach, sans miroir de pixels, et GPS/navigation uniquement téléphone. Dura enregistreur de référence non perturbé. Priorité P0 pente signée, altitude, vitesse instantanée, temps actif/temps total (distincts), FC et cadence ; P1 distance, vitesse moyenne et max, gains/pertes d'altitude ; P2 autres champs effectivement accessibles dans le mode, unités et provenance. Ne jamais présenter comme issu de Dura un calcul de l'application. Mesure manquante/périmée/ambiguë = tiret et silence de la fonction dépendante. D63 demeure : même une pente fraîche ne qualifie pas la chaussée, les classes ou une cible. D72 huit classes inchangées. Aucun autre retrait.

## Précision impérative du cycliste — 23/12/2026 : deux fonctions indépendantes

1. **Pendant la sortie : lecture du Dura en temps réel.** Objectif intégral :
   rendre accessibles dans CycloCoach AI toutes les informations numériques que
   le Dura affiche dans le mode vélo utilisé (pente, altitude, cadence, FC,
   vitesse instantanée/moyenne/maximale, distance, temps de roulage, etc.),
   selon leur disponibilité réellement démontrée. Priorités P0/P1/P2 = ordre
   de qualification, jamais réduction de l'objectif. Le coach exploite les
   valeurs fraîches et qualifiées pour adapter ses conseils/avertissements
   déjà autorisés, pas de recopie graphique, pas de commande au compteur.
   Cette fonction ne nécessite ni fin d'activité, ni export, ni import FIT,
   ni synchronisation cloud. Une liaison interrompue déclasse les valeurs ;
   aucun ancien FIT ou calcul de substitution présenté comme mesure Dura.
   Navigation GPS exclusivement CycloCoach AI/téléphone. Dura garde son
   enregistrement de référence et ses connexions habituelles.

2. **Après la sortie : import FIT volontaire et analyse complète.**
   Le cycliste termine l'enregistrement sur le Dura, télécharge/exporte
   son FIT original et l'importe dans CycloCoach AI comme prévu (D67).
   C'est la source de référence de l'analyse de la sortie, des comparaisons,
   de la progression, de la récupération et des futurs entraînements,
   complétée par les autres sources déjà prévues, sans supprimer une
   fonction. Ni la disponibilité, ni une coupure, ni l'absence du flux
   Dura temps réel ne conditionnent l'import FIT ou l'analyse. Le flux
   live ne remplace pas le fichier FIT, ne crée pas un faux FIT Dura,
   ne remplace pas les enregistrements historiques et ne déclenche pas
   un second import de la même sortie. Un journal local éventuel de contrôle
   est distinct de la sortie analysée ; rapprocher mesures live et FIT
   après STOP sert à vérifier la qualité technique, et non à fusionner
   les deux missions ni à reconstituer du temps réel après coup.

La préparation d'un profil MNT/GPX avant départ (R35K/L) est un complément
distinct pour l'anticipation ou une source de secours clairement identifiée,
pas le flux Dura et pas l'analyse FIT. La réponse COROS sur l'interface
temps réel reste prioritaire et non reçue à ce stade. Aucune nouvelle
manipulation, aucune activation et aucun retrait ; transcrire cette
précision dans les trois documents consolidés à la clôture du module.

### Critères avant essais
- P0 : délai mesure→réception→consommateur strictement inférieur à 2000 ms par échantillon exploité et âge inférieur à 2000 ms, dans les trois sorties distinctes au minimum ; mesurer également p50/p95/max, incertitude d'horloge, périodes non couvertes, longueur des trous. Timestamp appareil synchronisable/documenté ou comparaison par référence indépendante : sinon latence inconnue. Timestamp de réception seul n'est pas la date de mesure. Pour pente, séparer délai transport et retard de l'estimation de pente sur transitions physiques ; erreur en points de pourcentage et couverture stable, provenance, D63/R31F. Aucune présomption à partir du débit de notifications.
- Pour chaque champ, comparer uniquement aux périodes d'observation éligibles (source et cadence d'échantillonnage connues, mouvement/pauses selon sémantique). Propositions de seuils à valider avant terrain : ≥95 % couverture fraîche du calendrier attendu et <5 % pertes par sortie ; ne jamais imputer les intervalles non observés ou inventer fréquence nominale. Intervalle de mesure du capteur et délai de transport distincts ; comparer même unité, définition, fenêtre temporelle, pauses. Écarts et tolérances pilotés avant essais (non homologués), maximums sans bruit aberrant ; nouveau test ne valide pas sorties anciennes.
- Conserver provenance, champ, unité, qualité, identifiant d'époque éphémère, mesure/arrivée/consommation sur horloge monotone commune, incertitude temporelle, validité et fraîcheur ; distinguer 0 confirmé/absent. Pas d'identité de compte navigateur. Aucune perturbation de l'enregistrement ou de l'app officielle, aucune manipulation en circulation, ni changement de source automatique imposé hors permission préalable. Reconnexion automatique du même fournisseur autorisé seulement, nouvel epoch, pas de réutilisation des valeurs précédentes. Après arrêt/reprise, ne pas mélanger compteurs ou définitions. 
- Contrôler aussi état des données et durabilité au STOP ; comparer au FIT original correspondant après sortie, sans présumer que le FIT comporte une pente Dura ou ses timestamps exacts. L'écran du Dura à l'arrêt peut fournir une observation, pas une référence altimétrique indépendante. Comparaison réelle hors circulation par observateur qualifié si possible, sans filmer ni interagir en roulant. Si absence d'accès, critère indépendant reste ouvert, pas de validation par fixtures.

## Phase 0 : sources primaires vérifiées le 23/12/2026
- COROS liste les champs du Dura original (https://support.coros.com/hc/fr/articles/26920689006228-Personnalisation-des-pages-de-donn%C3%A9es-d-activit%C3%A9-sur-DURA) : temps actif excluant les pauses et temps total, pente actuelle, altitude, distance, D+/D-, vitesses, FC et cadence, tours, puissance seulement avec matériel compatible, etc. Cette liste décrit l'affichage, pas un protocole BLE. Temps actif du Dura n'est pas systématiquement identique à durée GPS en mouvement ; définir explicitement les deux. Source terrain du pourcentage non certifiée par le libellé.
- COROS suivi de groupe : https://support.coros.com/hc/fr/articles/27487786397460-Suivi-de-groupe-sur-DURA . Écosystème officiel affiche notamment vitesse/distance/durée pendant la sortie, avec téléphone à portée Bluetooth et application officielle en arrière-plan. Pas de preuve de source de chaque champ, fréquence, protocole tiers ou disponibilité altitude/pente/FC/cadence. Pas de lancement du suivi de groupe, partage géographique ou internet obligatoire.
- https://support.coros.com/hc/fr/articles/27153246643860-Associer-le-DURA-aux-capteurs-de-vitesse-et-de-cadence et https://support.coros.com/hc/fr/articles/27240069873812-Utilisation-de-DURA-avec-votre-montre-COROS : le Dura accepte les capteurs ANT+/BLE et reçoit aussi une FC de montres compatibles. Récepteur ≠ diffuseur de ces mesures vers tiers. Aucune option publique de relais Dura trouvée dans cette recherche ciblée ; ne pas conclure impossibilité.
- API partenaire, https://support.coros.com/hc/fr/articles/53181766856724-Acc%C3%A8s-%C3%A0-l-API-Partenaire : partage via OAuth, événements séance ~5 min, accès FIT, conditions d'entreprise et plateforme établie. Pas de télémétrie locale par seconde publiée. D67 : ne pas relancer intégration compte autonome ni ouvrir de compte/secret, import FIT volontaire conservé.
- Android HCI https://source.android.google.cn/docs/core/connect/bluetooth/verifying_debugging?hl=fr : le journal HCI complet peut contenir des données sensibles d'autres appareils, et activation peut demander redémarrage Bluetooth. Pas passive au sens de continuité du lien pendant activation. Ne jamais l'activer pendant sortie ni exiger rapport bug complet ; phase 2 conditionnelle à autorisation COROS, faisabilité sur seul Android sans root/clé ni extraction d'identifiants, consentement distinct, capture courte et métadonnées minimisées localement, pas de données brutes dans dépôt ou cloud. Pas d'analyse du contenu propriétaire sans cadre clair ; si chiffrement, authentification, autorisation indécise, ou rupture de la liaison nécessaire, HOLD. Aucun mode d'emploi d'extraction d'éléments privés.
- Conditions COROS https://www.coros.com/terms (restrictions d'accès automatisé, interférence et contournement) et règlement UE 2023/2854, art. 4 https://eur-lex.europa.eu/eli/reg/2023/2854/oj/fra (accès aux données aisément disponibles, en temps réel lorsque pertinent et techniquement possible, sous conditions). Cadre à invoquer auprès du constructeur pour demande de moyens autorisés, pas de verdict juridique d'applicabilité au Dura ni droit de contourner ses protections. Analyse non juridique. Demander avis/accord écrit COROS avant protocole propriétaire. CorosLink https://docs.coroslink.com/docs/overview projet tiers non officiel et essentiellement montres : pas une spécification DURA ni réutilisation d'authentification.
- Modèle Xiaomi Redmi 13 (vérification matérielle) : FAQ française https://www.mi.com/fr/support/faq/details/KA-909160/ indique explicitement absence de capteur de pression atmosphérique. Pas de nouvel essai pression sur ce modèle ; vérifier capacité sur futur appareil seulement sans achat imposé. Android TYPE_PRESSURE https://developer.android.com/develop/sensors-and-location/sensors/sensors_environment dépend du matériel. Android services de premier plan https://developer.android.com/develop/background-work/services/fgs/service-types : accès localisation et liaison appareils selon permissions et restrictions ; énergie/fiabilité à valider, aucun accès journal HCI garanti par application native. Web Bluetooth https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API ne fonctionne pas dans les workers et exige permission. Une coque native pourrait aider gestion arrière-plan, pas fabriquer un baromètre, ouvrir un service propriétaire ni garantir autonomie. D76 inchangée : étude comparative seulement ; choix explicite avant modification plateforme, installation ou distribution APK. PWA avec écran allumé reste voie actuelle.

## Phases et portes
| Étape | État au 23/12 | Prochain critère / arrêt |
|---|---|---|
| 0 recherche et demande officielle | Recherche primaire effectuée, R34Q demande envoyée et adresse confirmée, réponse technique non reçue. | Préparer questions fermées complémentaires, ne pas envoyer de doublon maintenant. Relance proposée au 4 janvier 2027 si aucune réponse (date interne, pas délai garanti par COROS). |
| 1 inventaire | R34 : 1/7 service standard batterie, 6 non exposés, trois canaux notify et 2 notifications sur 45 s, aucun champ sportif. | Ne pas refaire à l'identique. Complément seulement si nouveau réglage officiel identifié, au repos/test statique avec activité de TEST exclue de l'historique, app officielle ouverte/fermée selon autorisation sans couper jumelage ; pas de commandes métier inconnues, validation distincte. Un abonnement GATT écrit un descripteur standard : ne pas confondre avec écriture métier, pas d'abonnement supplémentaire sans raison. |
| 2 journal liaison existante | HOLD — autorisation et confidentialité à établir. | Ne pas interrompre la liaison en activité. Priorité capture minimale de métadonnées de flux si formellement autorisée, stockage local, absence données d'autres appareils/identifiants, arrêt à authentification/chiffrement/perturbation, pas de diffusion. Aucun changement de réglage maintenant. |
| 3 décision | PENDING. | A service standard documenté → banc lecture. B propriétaire accessible → obtenir spécification/accord explicite et ensuite banc. C protection/absence de données/aucun accès autorisé → « impossible sans accord COROS » pour cette voie, maintenir sources alternatives. Absence d'élément à ce jour ≠ impossibilité définitive. |
| parallèle, R35B | Contrat de télémétrie commun en replay non actif, fournisseurs et champs, réception déterminée à l'avance. | Brancher sources réelles seulement après examen de provenance, étalonnage/validation, comparaison FIT. Pas de remplacement automatique des anciens modules. |
| terrain | Aucune action actuelle. | Trois sorties compatibles ordinaires à regrouper ultérieurement ; capteurs/Dura/enregistrement préservés, STOP et R32AQ/R34G. Critères devront être appliqués aux vrais champs ; aucun nouveau trajet imposé. |

## Questions fermées pour le support (brouillon, non envoyé)
1. Dura première génération diffuse-t-il HR 0x180D, CSC 0x1816, Cycling Power 0x1818, FTMS 0x1826, Environmental Sensing 0x181A, ou autre service d'altitude/pente en rôle serveur BLE, oui/non ? Un réglage officiel est-il requis ?
2. Existe-t-il un SDK/protocole local documenté licence/permissions pour lecture des mesures live par application Android tierce sans navigation Dura, compte obligatoire dans Chrome, internet ou modification du micrologiciel, oui/non ?
3. Pour chaque champ P0/P1/P2, disponibilité, unité, signe, horodatage, fréquence et statut, définition exacte des temps, vitesse moyenne/max, altitude et pente, et conditions de reconnexion/coexistence COROS officielle ? Distinguer provenance compteur et calcul téléphone.
4. Suivi en direct : quels champs sont transférés du compteur au téléphone, existe-t-il un accès tiers local officiel hors réseau ; éventuel mode partenaire personnel ? 
5. Si interface non disponible, COROS peut-il fournir une voie documentée d'accès aux propres données de l'utilisateur en temps réel quand techniquement possible, et autorise-t-il une observation passive de métadonnées Bluetooth sans commande inconnue ? Demander réponse écrite et échéance estimée.

## Plan B par champ, source de secours (non-promue)
| Champ | Source possible | Comparaison/limite |
|---|---|---|
| Altitude P0 | Dura autorisé, GPS téléphone indicatif, profil connu/MNT + FIT personnels candidats R34A/J | GPS altitude/précision verticale non garantie ; Redmi 13 sans baromètre ; référence R31F séparée. |
| Pente P0 | Dura autorisé si preuve source/latence physique, profil préparé R34B/I/J | Pas de cible sans D63, inconnue en FREE-GPS quand preuve manque. Latence délivrance ≠ transition effective. |
| Vitesse P0 | GPS téléphone qualifié | Comparer au FIT et tenir compte cadence et filtrage ; si null/invalide, aucune valeur inventée. |
| Temps P0 | horloge monotone/session et événements pause/STOP, temps actif, total et déplacement distincts | comparer mêmes définitions Dura, pas de temps d'activité artificiel après perte/arrêt. |
| FC / cadence P0 | Polar H10 / Wahoo directs autorisés | tests présence, fraîcheur/reconnexion, zéro cadence confirmé distinct de coupure ; Dura ANT+ prioritaire, aucune modification sans arrêt. |
| Vitesse moyenne/max, distance P1 | GPS et journal local qualifiés, source compteur éventuelle | calcul sur temps/distance compatibles, couvrir trous et rejeter aberrations ; noms source affichés. |
| D+/D- P1 | Altitude/profil qualifié avec méthode versionnée | brut GPS bruité, pas de somme naïve ni D+ certain ; comparer méthodes. |
| Autres P2 | tours/variation FC/cadence mesurés, puissance uniquement si capteur présent, données propres au constructeur uniquement autorisées | état indisponible si absent, pas d'EvoLab, puissance, calories ou zones inventés. |
| Position | exclusivement téléphone, jamais Dura | GPS de navigation indépendant de toute télémétrie. |

Tous les essais logiciels sont indépendants, non actifs ; aucun dépôt de données personnelles, aucun retrait, aucune édition intermédiaire des trois documents. À la clôture du module uniquement rééditer ensemble cahier, maître et audit.

## R35B — Contrat commun, premier banc
Le module telemetry-contract.mjs est isolé en replay synthétique strict : 31 champs actuellement catalogués (P0/P1 et premiers P2, extensible aux autres données du mode Dura), un propriétaire autorisé par champ, pas de remplacement automatique, nouvelle époque à la reconnexion, valeurs cumulatives non réinitialisées, unité, horloge monotone commune et incertitude explicite, doublons sans rafraîchissement, conflits ou invalidités refusés, âge strict <2 s, aucune cible ou voix réelle, aucune entrée GPS du Dura. Un profil de parcours à venir utilise son propre champ, distinct de la pente actuelle. Les bornes de cohérence sur les nombres sont des paramètres pilotes de replay, non calibration sportive. Les fournisseurs réels et leur adaptation temporelle restent à implémenter après preuve. Le rapport fictif de trois sorties démontre uniquement le calcul de couverture/perte/latence, distingue délai transport et consommation, dénominateur inconnu = abstention, 2 s exact échoue, perte de 5 % exacte échoue au seuil pilote. Tests Node ciblés 32/32 réussis localement au 23/12, régression CI complète à contrôler après dépôt. Aucun test physique supplémentaire, module ouvert.
