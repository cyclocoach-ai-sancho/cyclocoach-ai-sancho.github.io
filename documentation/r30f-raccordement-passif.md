# R30F — raccordement limité des protections de récupération

R30E préparait le contrat ; R30F raccorde deux **écrans passifs existants**, sans retirer ni activer de fonction :
- `readiness/index.html` : vérification du journal avant l'ouverture de l'historique et des ressources. Le bouton d'interruption conserve sa fonction via AbortController. Les codes R23A sont préservés ; les états RECOVERY sont explicites, sans changement de données.
- `origin-backup/banc-r29y/index.html` : nouvel export refusé en cas de récupération incomplète, inconnue ou non admise. Contrôle avant la saisie de la phrase puis à sa confirmation ; l'adaptateur R30E continue de vérifier le journal à chaque inventaire. Une archive incomplète ne reçoit pas de clôture authentifiée. La vérification indépendante des fichiers déjà existants reste accessible, sans ouvrir l'historique. La phrase saisie n'est pas conservée dans les champs après refus.
- Nouveau manifeste exact du cache de ce banc seulement ; aucune suppression d'un cache existant d'une autre fonction. Une mise à jour des ressources en ligne sera nécessaire sur un navigateur utilisant une ancienne révision.
- Le test de l'écran R29Y utilise des états de journal injectés dans des données fictives pour qualifier le comportement des boutons ; R30E a séparément vérifié la comparaison et l'admission de la copie fictive. Aucune admission ou restauration opérationnelle n'est proposée à l'utilisateur.

Portée honnête : cela **ne protège pas toutes les anciennes pages indépendantes**, ne met pas en service une restauration réelle et ne vaut pas validation Android, du coach, ni de la navigation. Les autres bancs restent disponibles. La sortie terrain R29A5 ne change pas. D68/D69 maintenues.

Clôture du module : après R30F, audit transversal et inventaire vérifié, puis production/contrôle de la triple édition complète (cahier des charges, dossier maître, audit/dossier d'édition). Deux étapes estimées hors anomalie bloquante ; les qualifications terrain différées restent explicitement ouvertes.
