# R38O — réception Chromium sur runner, NON-ACTIVE

23 décembre 2026. Remplace uniquement le statut « workflow en attente »
de r38o-banc-son-affichage.md. Commit exact du banc :
`159e4f724a57da9fd83d9c397523715480fa4b8c` ; arbre
`3a45fc2027df5e369681ce3c4d37cbb7a42bc159` ; cache
`cyclocoach-native-r38o-v1-5729563de751a6a5`.
[Exécution GitHub 51335008444](https://github.com/cyclocoach-ai-sancho/cyclocoach-ai-sancho.github.io/actions/runs/51335008444),
job 158591559588 : statut completed/success, étapes 3 et 5 success.
Lecture des logs du job, pas simple présence du workflow.
16/16 tests Node (12 du banc, 4 du port audio R38N).

Résultat du script navigateur réel :
- `real-sw-exact-cache-count` : 151 ressources, cache contrôlé.
- `offline-reload-consent-reset-no-db` : rechargement hors réseau après
  blocage du serveur, consentement réinitialisé, aucune base avant accord.
- `one-primary-action-no-fake-sensors` : une action principale visible,
  mesures absentes sous forme de tiret.
- `real-web-audio-synthetic-hydration-visible-and-sensors-preserved` :
  Chromium réel, audio WAV **synthétique**, bandeau visible et gras,
  chiffres **synthétiques** FC/cadence préservés.
- `forged-direction-refused` : imitation d'un ticket de voix refusée.
- 303 requêtes locales ; zéro requête externe observée.
- `actualChromium:true, syntheticAudio:true, physicalAndroid:false,
  realDirectionClipPlayed:false, terrainValidated:false`.

Vrai navigateur sur Linux runner en simulation mobile, pas Android. Aucune
bibliothèque privée chargée sur le runner, aucun vrai clip directionnel
joué, aucune audibilité matérielle ou GPS/BLE réel. Le scénario directionnel
privé de R38O a été essayé séparément avec le fichier original et des
substituts DOM/audio. Ne pas fusionner ces preuves comme si le vrai clip
avait été joué dans Chromium. Les deux contrôles de continuité du même
commit (51335011977 et 51335008157) sont completed/success. Garde publique
toujours fermée, aucune production modifiée. L'accès à la prochaine sortie,
la préparation d'une trace exacte et la réception Android à l'arrêt
restent à conclure. D63/D68/D69/D74/D75/D77 inchangées.
