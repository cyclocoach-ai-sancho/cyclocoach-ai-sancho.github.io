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
