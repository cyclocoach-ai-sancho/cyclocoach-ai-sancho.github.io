# R34H — étude de transmission directe DURA et sources de pente
22 décembre 2026 — OUVERT, NON-ACTIVE.

## Hypothèse proposée par le cycliste
DURA = concentrateur des capteurs et de ses mesures (FC, cadence, vitesse, altitude et pente). La PWA recevrait un flux local documenté, sans dépendance Internet, avec les mesures directes historiques maintenues en secours. Aucun retrait D68, aucune modification de l'association actuelle, aucune opération téléphone.

## État des preuves publiques
- COROS documente la réception des capteurs BLE/ANT+ : https://support.coros.com/hc/fr/articles/27159435071508-Comment-associer-DURA-avec-des-capteurs-externes
- Champ de pente actuelle affiché : https://support.coros.com/hc/en-us/articles/26920689006228-Customizing-Activity-Data-Pages-on-DURA
- Principes baromètre / GPS COROS : https://support.coros.com/hc/fr/articles/11432277964052-Comment-les-appareils-COROS-mesurent-l-altitude
- Accès MCP (activités, FIT, séances et plans ; interrogation, pas de webhook) : https://support.coros.com/hc/fr/articles/53181619102996-D%C3%A9velopper-sur-COROS-MCP ; API partenaire (synchronisation et webhook résumé, pas de flux pente en direct documenté) : https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access
- Web Bluetooth, service GATT BLE autorisé uniquement : https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API . Une association DURA / téléphone, ou un champ présent à l'écran, ne prouve pas l'existence d'un service GATT public diffusant la mesure à une PWA.
- Redmi 13 sans capteur de pression ni gyroscope selon Xiaomi : https://www.mi.com/fr/support/faq/details/KA-909160/ . L'accéléromètre n'est pas un inclinomètre fiable en roulant sans étalonnage et rejet des accélérations : https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent .
- Inventaire privé des FIT R34A réexaminé : aucun champ standard record/grade observé dans le sous-ensemble route. Altitude présente sans preuve de méthode de calcul ni de provenance exacte. Le rapport chiffré reste privé. Ceci ne prouve pas l'absence de canal live ; aucun décodage de protocole propriétaire ni recherche de contournement.

## Décision de conception proposée
Priorité à une interface explicitement documentée par COROS pour lire localement/en direct, hors ligne, avec unités, horodatage réel, validité, fréquence de rafraîchissement, reconnexion, coexistence avec COROS App, compatibilité Android Chrome PWA et restrictions. Demande à préparer au support COROS, non envoyée : le DURA original expose-t-il un service BLE GATT ou SDK officiellement utilisable par une application tierce avec les mesures de pente, altitude, cadence, fréquence cardiaque, vitesse et distance durant la sortie, sans serveur ni app native intermédiaire ? Quelles caractéristiques, unités et conditions d'accès sont documentées ?

Tant qu'aucune réponse/observation ne qualifie ce canal, ne pas implémenter de UUID inventé, ne pas associer/dissocier DURA, ne pas remplacer les capteurs déjà testés. Si canal documenté, banc isolé de lecture, horodatage, fraîcheur, zéro/absence distincts, coupure, conflit de sources, prévention des doublons, fonctionnement hors réseau, et comparaison de pente sur trace de référence ; aucun passage automatique à une autre source en mouvement sans garde-fou. Les mesures directes Wahoo/Polar et GPS restent un recours. Vérification avec Dura affiché sans présumer une vérité métrologique (ex. seuil faux-plat).
Sans canal, R34A/B/C/G continuent ; diagnostic accélération séparé, jamais seul pour établir une classe ou une cadence. Préserver les 8 classes et la logique objectif/phase. Aucun achat ni abonnement nécessaire. Pas de livraison intermédiaire.
