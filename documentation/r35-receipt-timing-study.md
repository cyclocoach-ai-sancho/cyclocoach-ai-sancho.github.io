# R35I — mesurer les délais internes au téléphone (étude non active)

23 décembre 2026. Vérification du code exact R32AN (browser-observations),
de la liaison AutoChannel et des lecteurs HeartReader/CadenceReader déjà
existants. AutoChannel fournit performance.now() à feed lors du callback
characteristicvaluechanged. HeartReader.at est l'horodatage de ce callback
pour la valeur FC ; CadenceReader.packetAt est celui du dernier paquet,
eventAt celui du dernier événement de pédalage reçu qui a modifié les
compteurs. Un paquet CSC sans évolution des compteurs ne doit pas rajeunir
la cadence. Les ticks CSC servent au calcul de cadence entre événements ;
ils ne sont pas une horloge UTC du capteur ni une preuve de l'instant
physique de la mesure. R32AN projette ces horodatages vers l'époque du
journal. La date de position GPS est une autre base temporelle.

## Banc R35I

Sonde volatile et strictement réservée aux fixtures, sur les instances
existantes des lecteurs et le callback GPS. Aucune nouvelle subscription
BLE, lecture de caractéristique, GATT, watch GPS, commande au Dura,
modification du journal ou du banc terrain gelé. Le test intégré utilise
le vrai createBrowserObservations, les vrais décodeurs, mais uniquement
des dépendances GPS/BLE et une horloge synthétiques injectées. Il ne
se connecte à aucun matériel et ne met pas en service le coach.

Pour une observation originale liée au SAMPLE, la sonde distingue :
- callback de réception côté téléphone, sur horloge monotone ;
- fin du décodage / callback GPS ;
- retour de lecture du SAMPLE ;
- entrée du consommateur **fictif** de la donnée.

Délais par champ : réception→décodage, décodage→lecture,
lecture→consommateur, réception→consommateur, avec borne d'incertitude
de l'horloge explicitement déclarée dans la fixture. La stricte limite
de 2 s appliquée à cette dernière durée ne prouve en rien le délai
physique capteur→coach. GPS : la date epoch du fix sert à corréler
l'observation, pas à calculer arbitrairement un délai monotone.
BLE : liaison à l'horodatage original du lecteur via la correspondance
d'horloge du SAMPLE ; un autre horodatage ne peut pas emprunter la
réception la plus récente.

Une mesure d'origine répétée ne fournit pas un nouveau résultat de
délai ; un cache, une rupture, une horloge rétrograde, une erreur GPS,
un événement remplacé ou un ticket déjà consommé ne permettent pas
de rajeunir une observation. L'âge interne reste inconnu sans réception
liée au SAMPLE. Les compteurs de callbacks et d'originaux sont
des dénombrements, pas des taux de perte (calendrier attendu absent).
Aucune valeur sportive, coordonnée, identité, octet BLE ou donnée
personnelle n'est renvoyé ou conservé durablement par la sonde.

## Ce qui reste à établir

- Interface COROS documentée et autorisée, contenu par champ, horodatage
  réel et cadence d'échantillonnage, non-perturbation du Dura.
- Mesure physique distante distincte de l'arrivée côté téléphone,
  correspondance et incertitude entre horloges ; si inconnues, ne pas
  déclarer le délai de bout en bout <2 s.
- Consommation par le vrai coach, lors d'une future campagne autorisée,
  séparation des phases d'étude, aucune prescription avant qualification.
- GPS, BLE directs et pente restent soumis aux essais réels prévus.
  La qualification de pente D63/R31F et les huit classes D72 ne changent pas.

13 nouveaux tests, syntaxe vérifiée localement ; CI avec les dépendances
historiques exactes à contrôler. Aucune sortie ni manipulation demandée
au cycliste aujourd'hui. Aucune livraison intermédiaire, ni retrait de
fonction, ni modification de l'installation.
