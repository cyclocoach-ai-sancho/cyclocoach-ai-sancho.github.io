# R32H — Décision après le test de continuité masqué

NON-ACTIVE. Test de validation relative terminé, qualification de l'identité routière et du guidage NON acquise.

- Le test masqué conserve une référence relative construite à partir de la même source cartographique. Il ne dispose pas d'une vérité terrain indépendante et ne mesure pas la précision GPS générale.
- Le nombre d'ambiguïtés effectivement créées par le masquage de cordes courtes est beaucoup plus faible que le nombre de fenêtres éligibles. Les groupes non observés ne sont pas validés. Les taux d'accord sont à lire avec leurs petits dénominateurs et avec la couverture des suggestions ; des sorties et des routes peuvent se répéter.
- Le rapport privé distingue les suggestions avec mêmes repères / continuité seule / appui du cap et de la distance / transitions entre ways. Des désaccords existent dans l'extension par transitions entre ways. Cette extension reste un diagnostic R31D, sans promotion en rattachement opérationnel. Même les suggestions concordantes entre repères de même way ne certifient pas une identité.
- Une observation masquée classée unique peut différer de la référence initiale : un statut unique n'est donc jamais à lui seul un certificat de bonne route. Ne pas traiter la disparition d'une ambiguïté comme une preuve de résolution exacte.
- Donner la priorité à l'abstention en cas de perte de données, ambiguïté, conflit ou transition insuffisamment corroborée. Ne pas générer d'instruction de direction à partir de cette étude. Ne pas optimiser les seuils a posteriori et réutiliser les mêmes résultats comme preuve indépendante ; un nouveau réglage exigerait un protocole séparé.
- R31D conservé : mêmes agrégats sur les deux univers source/V4 ; l'observateur local optionnel des suggestions ne change pas la sortie statistique historique.
- Rapports détaillés et dénominateurs, résultats par catégorie, logs et empreintes conservés dans le point de reprise privé. Pas de coordonnées, dates ou way IDs privés publiés. D68/D69 : aucun retrait ni livraison intermédiaire.
