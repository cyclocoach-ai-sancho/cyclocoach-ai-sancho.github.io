# R38M — Rejeu des directions sur la source routière R38L, NON-ACTIVE

## Objet
Raccorder les acquis R32N (projection et progression) et C45 (manœuvre,
anticipation, priorité) sur les deux fenêtres cartographiques R38L, sans
autoriser le guidage terrain. Ne pas traiter les coordonnées interpolées
comme une réception GPS physique. Les paquets et tracés exacts restent privés.

## Résultat reproductible
`node supplement/r38m-real-guidance-replay.mjs <répertoire privé des paquets R38L>`.
Réexécution de la liaison épinglée V4 et des manœuvres, 20 km/h simulés,
échantillon toutes les 2 s, précision déclarée fictive 3 m, 1 059 positions.
Le rejeu utilise l'observateur existant, non une progression injectée.
Un mouvement corroboré sur deux intervalles, précision <= 8 m, âge <= 4 s,
progression et déplacement compatibles sont exigés. Silence si défaut.
Politique C45 conservée (approche 150 m, imminente 25 m) avec garde d'étude
de 8 m minimum; rond-points écartés du rejeu, aucune nouvelle qualification.

| Mesure | Fenêtre 1 | Fenêtre 2 |
|---|---:|---:|
| Positions synthétiques sur données routières réelles | 538 | 521 |
| Manœuvres candidates | 4 | 4 |
| Approches uniques | 4 | 4 |
| Imminentes uniques | 4 | 4 |
| Distances d'approche (m, min–max) | 115–147 | 140–148 |
| Distances imminentes (m, min–max) | 15–25 | 15–25 |
| Instants de présentation flèche/texte/distance | 49 | 51 |

Pour les 16 intentions vocales : correspondance textuelle exacte dans
le catalogue Antoine; bip prévu de 140 ms, démarrage programmé à +300 ms
selon R38D. Priorité C45 réutilisée : collision volontaire hydratation/direction
confirmée dans une fenêtre; le rappel ordinaire est annulé. Créneau audio
**fictif de 3 s**, pas une durée de clip mesurée ni un nouveau lecteur.
Les étiquettes visuelles contiennent explicitement « Simulation ».
La direction est annulée lors d'une perte de qualité GPS simulée;
aucune direction/présentation au moment de ce défaut. Fixes périmés et
stationnaires, absence d'accord au rejeu, empreinte erronée refusés.
L'union de 20 km reste refusée par `RESTRICTIONS-UNRESOLVED` (R38L).
13/13 contrôles ciblés des adaptateurs de manœuvre et du port audio existant.

## Réserves et suite
Aucun rendu réel Chrome, aucune voix lue, aucun test de pixels ni d'audibilité.
Le catalogue de textes n'est pas une preuve de disponibilité locale des
clips. Aucun routage actif, aucune modification du banc R38K ou de sa
garde, pas de seconde acquisition GPS/BLE. Le port unique R38D/J doit
encore accueillir les clips de direction effectivement vérifiés, et le
banc exact devra être reçu avec son cache hors ligne et le parcours
choisi. Les deux fenêtres n'établissent ni fermeture des données routières
ni véracité des panneaux. Absence d'association routière n'autorise
aucun recalcul sur le terrain. L'anticipation historique n'est pas une
nouvelle mesure de latence physique. Pas de consigne cadence selon la
pente tant que D63 bloque. D68/D69/D74/D75/D77 inchangées. Aucun test
cycliste imposé maintenant. Registre mis à jour au fil du module,
réédition intégrale des trois livrables à sa clôture.
