# R35H — comparaison descriptive après STOP, journal existant et FIT original

23 décembre 2026. Banc de revue indépendant, non déployé. Aucun remplacement
du journal R32R, de R32AN/AQ gelés, de la concordance R32W ou de R34G.
Le module importe leurs fonctions existantes, sans dupliquer l'enregistrement
ni ouvrir un stockage ou une connexion COROS. Pour une utilisation future,
consentement explicite et action à l'arrêt, mode FREE-GPS seulement.
Le programme accepte un journal vérifié et des octets FIT fournis en mémoire ;
aucun fichier, identifiant d'appareil ou compte n'est lu par lui-même.
Les tests utilisent exclusivement les fixtures existantes.

1. Vérifier intégrité de la chaîne du journal et STOP. Copier les octets
   originaux du FIT, vérifier CRC, session et critères de concordance R32W
   (temps, géométrie, distance roulante, couverture). En cas de doute
   renvoyer MATCH-REVIEW sans aucune comparaison. Le résultat
   CONCORDANCE-CANDIDATE n'est ni identité certaine ni fusion de sorties.
2. Sélectionner les extrémités des pas roulants acceptés par R32V
   (continuité, vitesse, positions), une seule occurrence par événement.
   Comparer FC, cadence, vitesse GPS (convertir km/h FIT en m/s),
   altitude GPS indicative (précision verticale renseignée >0 et ≤20 m
   selon le pilote R35D). Les sources FC/cadence sont celles du journal ;
   l'identité Polar/Wahoo n'est pas certifiée par le contenu du SAMPLE.
3. Par champ : horodatage original du journal et position à ≤1 s d'intervalle,
   âge journal strictement <2 s au SAMPLE ; apparier à un enregistrement
   FIT unique, temporellement et géographiquement proche (≤1 s/10 m),
   refus d'une égalité ambiguë, jamais de double paire. Valeur originale
   répétée non comptée plusieurs fois ; original contradictoire exclu,
   même si le conflit apparaît dans un SAMPLE plus tardif. Traiter les
   valeurs manquantes comme absentes, non comme zéro. Cadence zéro seulement
   confirmée selon le journal. Ce filtrage est descriptif et conservateur.
4. Retourner pour chaque champ les dénominateurs (événements SAMPLE
   roulants éligibles, originaux, paires), refus et quantiles d'âge au
   SAMPLE, biais journal moins FIT, p50/p95/max des écarts absolus,
   seulement à partir de 60 paires pour les mesures d'écart. Les
   tolérances pilotes reprises de R35C sont illustratives. L'accord
   des seules paires ne qualifie ni la couverture ni une source.
   Les portions stationnaires, trous et pauses ne sont pas un test
   de disponibilité, et le rapprochement ne prouve pas une cadence
   nominale de notification.
5. Les compteurs de temps et distance partielle de R32R et les déclarations
   de session FIT sont présentés séparément. Pas d'assimilation temps
   enregistrement / temps actif COROS, de calcul naïf du dénivelé,
   de comparaison de distance partielle au total FIT ni de création
   d'une pente. L'altitude FIT ne prouve pas l'origine barométrique.
   R34G conserve son évaluation des fenêtres altimétriques.
6. Dans R32AN browser-observations, l'horodatage GPS est celui du fix,
   mais pour le BLE il est projeté depuis reader.at ou reader.eventAt :
   notification/événement original côté téléphone, pas nécessairement
   instant physique de mesure dans le capteur. Le rapprochement temporel
   BLE/FIT est donc approximatif. La date de SAMPLE existe, mais pas les
   trois horodatages distincts (mesure physique, réception, consommation),
   ni le calendrier attendu des notifications. Le rapport expose cette
   base temporelle par champ, sans certifier la date physique. Latence de bout en bout, perte de paquets,
   reconnexion et non-perturbation du Dura restent non démontrées.
   R35B/G ne doivent pas être appelés avec des horodatages fabriqués.
   Le rapport reste descriptif, ne peut qualifier aucune pente ou
   mettre en service un conseil sportif. Les empreintes de chaîne et FIT
   servent uniquement à relier la revue locale aux sources originales ;
   aucune donnée réelle ne doit être publiée sur le dépôt.

Douze tests utilisant les vrais vérificateurs de chaîne et
CRC, les fixtures correspondantes, les valeurs manquantes et l'accord
ou désaccord des champs. Contrôle syntaxique local ; CI en dépôt à
vérifier avec les dépendances historiques exactes. Aucune sortie ni
manipulation demandée aujourd'hui. Version installée inchangée ;
D63, D68, D69, D74, D75, D76 conservées.
