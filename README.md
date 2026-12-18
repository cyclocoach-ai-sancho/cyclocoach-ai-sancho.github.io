# CycloCoach AI — espace d'hébergement dédié (R21Q)

Origine prévue : https://cyclocoach-ai-sancho.github.io. Ce dépôt distinct n'héberge que du code public ; ne jamais y enregistrer de jeton OAuth, secret, données d'activité, export d'historique ou sauvegarde privée. Le dépôt historique sancho-svg/cyclocoach-test demeure intact.

Le point d'entrée est un contrôle d'adresse et de stockage fictif, sans connexion au compte, sans import ni migration. Il exige l'origine HTTPS exacte et une page de premier niveau ; il écrit puis relit la chaîne SIM dans une base éphémère au nom aléatoire sous verrou, puis supprime cette seule base. Le résultat ne valide pas les autorisations OAuth, le stockage de vrais jetons ou une connexion COROS. L'absence de partage d'origine avec les bancs précédents ne garantit pas à elle seule la sécurité : revoir droits effectifs côté fournisseur, CSP, dépendances, renouvellement, déconnexion, migration locale et restauration avant tout accès réel. Ne pas supprimer l'ancienne application ou ses données.

R21Q : préparation de l'adresse dédiée sur GitHub Pages, aucun frais ou service de calcul introduit par ce code.

## Décision d'architecture — 18 décembre 2026

- Ancien environnement : https://sancho-svg.github.io/cyclocoach-test/ (développement, bancs de validation, référence historique). Le dépôt et les données locales existantes sont conservés sans suppression ni transfert automatique.
- Nouvel environnement : https://cyclocoach-ai-sancho.github.io/ (future application définitive). Une organisation GitHub Free et un dépôt public distinct ont été créés ; le connecteur GitHub a été autorisé sur le nouveau dépôt sélectionné. Ne publier que les ressources de code nécessaires, aucune donnée personnelle ni autorisation de compte.
- Motif : les deux noms d'hôte constituent des origines Web distinctes. Les anciens bancs ne doivent pas partager le stockage de la future autorisation durable COROS. L'isolation réduit les interférences et permet de promouvoir seulement les fonctionnalités validées ; elle n'est pas à elle seule une garantie contre les scripts de la nouvelle origine.
- Conséquence : IndexedDB, données applicatives et caches de l'ancien hôte ne sont pas automatiquement disponibles sur le nouveau. Planifier export local vérifié, import contrôlé, contrôle des originaux FIT et des catalogues, prévention des doublons, sauvegarde externe et retour arrière. Ne retirer l'ancienne installation qu'après validation explicite de la migration, sans perte d'historique.
- Réception R21Q : commit 3e70bdbfe06ed6341babdb769c54d8b0c3428e87, déploiement Pages 50316079090 réussi, lecture publique et stockage fictif testés depuis un navigateur Chromium : HTTPS-OK / STOCKAGE-OK / EFFACE. Aucun test de connexion réelle ni transfert de données.
- Suite : vérifier droits effectifs COROS, nouvelle inscription OAuth et adresse de retour, renouvellement sécurisé, déconnexion et récupération après interruption. Conserver le fonctionnement manuel/hors ligne et la gratuité. Ne pas présenter le site de préparation comme application définitive livrée.

Références : politique de même origine (https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) ; hébergement GitHub Pages (https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Ce jalon est à reprendre à la prochaine consolidation du cahier des charges et du dossier maître, en fin de module.

## R21R — compatibilité depuis la nouvelle origine

coros/preflight.html lit uniquement deux documents publics fixes de COROS Europe sur action volontaire, sans cookies, redirection, inscription ni connexion au compte. Le diagnostic sépare cohérence des métadonnées, endpoints, client public, PKCE, code, renouvellement déclaré et portée générique mcp.tools. Une portée générique ne constitue pas une preuve de droits distants en lecture seule. La disponibilité réelle du renouvellement et des permissions doit être confirmée séparément. coros/return.html est délibérément inactif ; ne pas lancer de flux vers cette adresse avant mise en place de la protection du retour. Les paramètres de requête peuvent avoir atteint l'hébergeur avant nettoyage ; aucun échange de jeton. Cinq tests locaux réussis (node --test coros/preflight.test.mjs). Aucun secret ni donnée d'activité.

Contrôle réel depuis la nouvelle origine, le 18/12/2026 : PUBLIC-OK / 1111111 / RENOUVELLEMENT-DECLARE / DROITS-NON-VERIFIES. La page register.html propose ensuite l'inscription publique du nouveau client sur action explicite du cycliste, avec code et renouvellement déclarés, PKCE prévu, callback dédié inactif. Validation stricte des sept indicateurs de retour : identifiant, absence de secret, méthode publique, URI exacte, portée, grants, réponse. Un écart garde le candidat en quarantaine uniquement si les quatre premiers critères sont satisfaits ; aucun secret ni réponse brute n'est conservé. Un repère persistant empêche la répétition après résultat ambigu. Aucun flux OAuth ni compte autorisé, même après réussite. Onze tests locaux réussis (node --test coros/*.test.mjs). Inscription réelle et permissions encore à valider.

## R21R — résultat réel de l'inscription, le 18 décembre 2026

Résultat Android transmis : ECART-201-1111010. HTTP 201 : inscription signalée comme créée. Identifiant, absence de secret, méthode publique, retour exact et grants code/refresh conformes. Portée et types de réponse non conformes ou absents ; le diagnostic binaire ne distingue pas ces cas. L'identifiant candidat est en quarantaine locale, sans autorisation ni échange, aucun nouvel enregistrement automatique. Les métadonnées publiques de la CI historique (job 155184064201, 18/12/2026) annonçaient openid, mcp.tools, offline_access ; elles ne démontrent ni la portée strictement en lecture seule ni la valeur de la réponse d'inscription. CIMD non annoncé à cette date. Ne pas déduire une autorisation du HTTP 201. Le client reste bloqué en attente de clarification COROS sur les valeurs de scope et response_types au retour d'inscription publique, la nécessité de offline_access pour le renouvellement, les droits en lecture seule et la procédure de vérification d'une inscription existante. Ne pas communiquer l'identifiant candidat, les données sportives ni les secrets pour cette clarification. Aucun nouvel essai Android demandé à ce stade.

## R22A — contrôle préparatoire des sauvegardes pour migration

Le module migration/preflight.mjs contrôle en lecture seule le conteneur R9N .ccbackup : format, inventaire borné, longueurs exactes des archives, index et FIT indépendants, empreintes SHA-256 individuelles, absence de doublons et interruption. Six tests sur octets fictifs. La preuve porte sur la concordance avec les empreintes déclarées dans le fichier, pas sur l'authenticité d'une sauvegarde ni la validation du catalogue, du CRC FIT ou de la cohérence sportive. Le validateur R9N/R9O complet reste nécessaire avant persistance et activation. Aucun raccordement à une page, aucune lecture de données utilisateur ou écriture locale. En particulier, une sauvegarde R9N est privée et non chiffrée ; ne jamais la publier ou la transmettre avec un diagnostic. Conserver intact l'original et l'ancien environnement. L'étape suivante doit intégrer le validateur historique et les preuves de migration avant toute manipulation du cycliste.

## R22B — validation complète en lecture seule sur le nouvel hôte

46 modules JavaScript historiques, issus du commit 00017ba6f0f83ec152fc37841c4f64974aa3f8e2, placés sous migration/legacy sans réécriture ; correspondance des 46 SHA Git vérifiée localement. Le manifeste migration/legacy-manifest.json donne les chemins et empreintes sources. Le validateur R9N d'origine recalcule le contexte après la preuve des octets R22A. Vérification sur un conteneur produit par makeBackup avec deux activités de vrais FIT binaires fictifs, rejet d'un catalogue falsifié pourtant cadré et intègre en octets, rejet après altération et annulation. 21 tests locaux au total pour le nouveau dépôt (COROS, R22A et R22B), 4 nouveaux. La page migration/index.html exécute la validation dans un worker séparé, avec progression bornée et bouton d'interruption ; elle n'écrit aucune donnée. L'utilisateur ne doit pas encore ouvrir de sauvegarde réelle sans consigne. Aucune restauration, activation, transfert ou publication de données. Le test Chromium réel et le stockage transactionnel de la restauration restent à réaliser. Ce premier périmètre couvre uniquement R9N (archives, paramètres de base et FIT indépendants), pas toutes les autres bases de l'application.

## R22C — préparation du stockage isolé transactionnel

R22B confirmé en CI (run 50319692842 : 21/21 tests et Chromium, aucun stockage ni requête externe pendant validation). R22C prépare une base IndexedDB distincte contenant une seule sauvegarde R9N privée, conservée comme Blob exact. Validation complète avant écriture ; empreinte par blocs bornés ; transaction atomique sans écrasement ; nouvelle ouverture et revalidation complète après commit. Les cas d'échec après commit ne sont pas assimilés à un rollback. Banc Chromium exclusivement fictif : refus d'archive corrompue, rollback forcé, concurrence, persistance, altération du stockage et isolation des bases. Aucun bouton d'écriture réelle ni activation, aucune donnée personnelle ; ne pas utiliser de fichier réel avant instruction. Résultats du nouveau banc à confirmer dans GitHub Actions. Les autres bases (parcours, préférences hors R9N, etc.) restent à inventorier et traiter séparément.

R22C confirmé sur GitHub Actions : run 50322305055, job 155228066657 ; 21/21 tests et banc Chromium transactionnel réussi (rollback, conflit, relecture, altération, isolation). Aucun essai personnel.

## R22D — écran guidé de copie locale, sans activation

migration/restore.html : adresse HTTPS dédiée, lecture de la copie existante d'abord, sélection locale puis validation complète en worker, confirmation explicite distincte avant stockage, relecture après transaction et au rechargement. Interruption coopérative ; en cas d'incertitude sur l'état de la transaction, demander une nouvelle ouverture, jamais affirmer un rollback non vérifié. Un seul bouton d'action active par étape. Aucun téléchargement, aucun envoi de contenu, aucun écrasement, aucune activation et aucun accès à la base historique. Le résultat de diagnostic ne contient qu'un code, aucun nom de fichier ou donnée sportive. CI avec sauvegarde entièrement fictive ; l'utilisateur doit conserver l'archive privée originale et l'ancien environnement. Les autres magasins restent hors périmètre et COROS n'est pas activé. Test Android avec sauvegarde R9N seulement après succès confirmé de la CI et déploiement.

### R22D — résultat Android réel, 18 décembre 2026

Code transmis par le cycliste : R22D · COPIE-VERIFIEE · NON-ACTIVEE. CI run 50322674855 (job 155229333933 : 21/21 tests et Chromium, confirmation explicite, relecture après rechargement, aucune requête externe) ; GitHub Pages run 50322672357 réussi. Le résultat Android atteste que l'interface a contrôlé la copie R9N locale isolée ; ni nombre d'activités ni contenu privé transmis. Cette preuve ne constitue pas encore une activation ou une migration de toutes les autres bases. Conserver la sauvegarde originale et l'ancien environnement. Étape suivante : relecture du contexte coach depuis la copie locale, sans écriture ni activation.

## R22E — aperçu local du contexte coach restauré

Lecture de la copie R22C par le validateur R9N historique ; aucune réécriture des algorithmes historiques. Le résumé du coach n'est demandé que dans ce chemin, et n'est pas exposé par défaut au contrôle R22B/R22D. Les permissions du contexte, les effectifs et les garde-fous du coach sont vérifiés avant affichage. Vue locale en worker avec interruption, sans nouveau fichier ni stockage, sans prescription, adaptation, apprentissage, estimation de récupération ou activation. Les groupes de preuve sont descriptifs et ne sont pas assimilés à des gains physiologiques. Le seul code de résultat copiable ne contient pas les données affichées. 24 tests locaux réussis ; banc Chromium étendu pour absence de copie, relecture après copie et égalité exacte du contenu stocké avant/après. CI et publication à confirmer. Les autres magasins restent à migrer séparément.

### R22E — validation Android réelle du 18 décembre 2026

Code transmis : R22E · CONTEXTE-OK · NON-ACTIVE. La relecture automatique de la copie R9N locale et la production du résumé du coach sont confirmées sur Android, sans sélection de fichier ni activation. CI run 50325612665, job 155239575161 : 24/24 tests, Chromium et comparaison octet par octet avant/après réussis ; Pages run 50325610868 réussi. Aucun contenu privé ni effectif transmis. Ce résultat valide le chemin R9N de lecture descriptive, pas l'intégralité des stockages de l'application, la synchronisation COROS réelle ni la prescription automatique.

## R22F — inventaire préalable des autres stockages

Références : CDC V3.20 DATA-06 et exigence de frontières d'origine (lignes 484–486 et 813). Audit du dépôt historique au commit 00017ba6f0f83ec152fc37841c4f64974aa3f8e2 : arbre complet 4691 entrées. Analyse ciblée des sources de stockage, non audit exhaustif de tous les anciens bancs. Une page de métadonnées uniquement a été ajoutée à l'ancien dépôt (commit 54f85e6c12c939e8076ff05415a761528c4295fb, migration-r22f/index.html), puisque IndexedDB est isolé par origine. Aucun code historique modifié. Pas d'ouverture de base, lecture de valeurs, contenu de caches, écriture, suppression ni export personnel. Le code diagnostique contient seulement 13 indicateurs de présence dans l'ordre ci-dessous, puis les effectifs de noms de cartes R19E/G/H, noms correspondant aux préfixes de bancs fictifs audités, autres noms inconnus, nombres de clés localStorage/sessionStorage et nombre de caches. X signifie non mesurable. Une présence ne prouve ni contenu ni pertinence ; les préfixes de banc ne prouvent pas non plus qu'un contenu est fictif. Aucun nom inconnu n'est affiché. Si la liste IndexedDB est indisponible, arrêt explicite sans ouvrir les bases. CI dédiée et test Android à confirmer. Le banc ne réalise pas la migration des données autres que R9N.

Ordre DB (13 positions) et sources historiques :
1. CycloCoach — storage.mjs (rides/settings)
2. CycloCoachRoutes — route-memory.mjs
3. R8F archives — banc-r8f2-stockage/storage.mjs
4. R9F génération — banc-r9f-generation/store.mjs
5. R9I journal — banc-r9i-journal/store.mjs
6. R9K FIT — banc-r9k-storage/store.mjs
7. R9O récupération — banc-r9o-recovery/restore.mjs
8. R9P générations — banc-r9p-generations/generations.mjs
9. R10O calendrier confirmé — banc-r10o-local-confirmations/ledger.mjs
10. R10S sensations — banc-r10s-wellbeing-journal/journal.mjs
11. R11N disponibilités — banc-r11n-disponibilites/availability.mjs
12. R16B rendez-vous — banc-r16b-stockage-rendezvous/store.mjs
13. R18X traces privées — banc-r18x-fantome-capture-prospective/store.mjs

Les ressources cartographiques et caches sont distincts des données sportives. Ne jamais recopier globalement les bases de banc, sessions, caches ou données inconnues ; sélectionner les exportateurs versionnés nécessaires après inventaire, valider leur schéma, copier sans écraser et conserver les originaux. Le client COROS reste en quarantaine.

### R22F — résultat Android réel du 18 décembre 2026

DB-1011111111100 · MAP-0 · FIX-0 · AUTRES-514 · LS-30 · SS-0 · CACHE-301. Présence des bases CycloCoach, R8F, R9F, R9I, R9K, R9O, R9P, R10O, R10S et R11N. Absence des trois noms exacts CycloCoachRoutes, R16B et R18X ; absence de noms identifiés par les motifs MAP/FIX retenus, non preuve d'absence de routes, rendez-vous, cartes ou bancs sous d'autres noms. 514 noms non classés et 301 caches : ne jamais les assimiler automatiquement à du fictif ni les copier/supprimer en masse. Les 30 entrées localStorage ne sont ni ouvertes ni classées. CI ancienne origine run 50327488924, job 155246123165 : 3/3 tests et Chromium ; Pages 50327487732 réussie. Prochaine priorité : R10O (confirmations), R10S (sensations) et R11N (disponibilités), lecture exacte, export local protégé, restauration isolée nouvelle origine et qualification des confirmations contre les sources. Aucune activation.
