# R35J — consommateur commun de télémétrie (étude non active)

23 décembre 2026. Raccorde les projections existantes R35B (contrat commun
par champ et données Dura fictives), R35D (capteurs directs/GPS), R35E
(compteurs locaux partiels), sans aucun accès radio ou compte ni nouvelle
acquisition. Les deux projections locales reçoivent le même SAMPLE ;
aucun deuxième journal, stockage ou connexion aux capteurs. Le banc de
navigation R32AN/AQ, le code R34H, R34B/I/J et les consignes restent
inchangés. Le résultat est uniquement un cadre de diagnostic fictif.

## Choix explicite, à l'arrêt et non modifiable dans la session

- DIRECT : Polar, Wahoo et GPS téléphone candidats à FC, cadence, vitesse,
  altitude indicative ; champs non raccordés indisponibles.
- DURA-FIXTURE : données fictives au format exact R35B, uniquement pour
  champs du catalogue dont Dura peut être propriétaire. Cela ne déclare
  pas ces champs effectivement disponibles sur le compteur réel.
- HYBRID-FIXTURE : proposition de repli si COROS ne permet qu'un
  sous-ensemble des champs. Choisir à l'avance et explicitement la liste
  des champs Dura fictifs ; les autres champs directs gardent leur propre
  propriétaire. Exemple : pente et altitude venant du Dura, cardio et
  cadence des capteurs directs. Pas de source implicite, pas de passage
  automatique au capteur direct après perte d'un champ Dura.
  Ce choix mixte est préparé en étude seulement (non activé).

Les 31 champs du catalogue sont représentés avec propriétaire, unité,
valeur ou absence, état, âge, origine et niveau de confiance. Les
statistiques locales de portions observées et chronomètres restent à
part, étiquetées CALC-FIXTURE et partielles ; aucune confusion entre
compteurs COROS et mesures/cumul du téléphone. Profil anticipé R34B/I
et comparaison FIT R35H restent des études distinctes. Aucun champ
ne devient entrée utilisable par le coach : coachInputs est entièrement
nul et toutes les autorisations sont fausses.

## Garde-fous

- Fraîcheur et doublons respectent R35B/D. À partir de 2 s (incertitude
  comprise) la valeur disparaît. Après pause/reprise et interruption,
  un ancien original ne reprend pas valeur. La reconnexion du même
  propriétaire Dura dans une nouvelle époque exige les autorisations
  R35B ; aucun compteur cumulatif n'est réinitialisé implicitement.
- Si une enveloppe Dura est structurellement incohérente, suspendre
  ce fournisseur, nouvelle sélection explicite à l'arrêt. En mode mixte
  les champs directs expressément sélectionnés ne sont pas affectés.
  L'invalidité d'une valeur de champ est isolée selon R35B.
- Comparaison indicative FC/cadence : seulement quand les deux
  horodatages synthétiques sont à ≤1 s d'intervalle ; différence >5 bpm
  ou >3 rpm (pilotes R34H) = conflit, jamais moyenne ni substitution.
  L'original litigieux reste masqué même si le capteur contradicteur
  devient absent ; seule une mesure Dura plus récente ouvre une nouvelle
  comparaison. Accord ne signifie pas qualification.
- La navigation garde exclusivement le GPS téléphone ; aucune coordonnée
  Dura n'est reçue/exportée ni écrite dans le journal. Interruption,
  pause, arrêt ou incohérence d'état de session interdisent toute
  présentation comme donnée courante. Pente indicative ou inconnue
  ne fournit jamais de cadence cible (D63/D72).
- R35I reste un banc de mesure des délais internes, pas un horodatage
  physique validé. R35G/H et essais réels doivent précéder toute
  activation future.

15 nouveaux tests ciblés préparés, syntaxe vérifiée localement. CI
globale à contrôler avec les dépendances historiques exactes. Aucun
nouvel essai terrain demandé. Aucun retrait de fonction ou changement
installation ; réédition des trois documents à la clôture du module.
