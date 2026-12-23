# R38Q — diagnostic ciblé des restrictions et détour conservateur (NON-ACTIVE)

23 décembre 2026. Reproduction `supplement/r38q-restriction-audit.mjs` sur les
entrées privées R38P/R38L existantes. Aucune localisation, trace ou identité de
voie publiée. Ne pas remplacer le compilateur V4 ni le verrou strict R38H.

## Résultat mesuré sur l'enveloppe R38P

La liaison trace/manifeste/révision est recalculée et identique. Les six
relations non résolues ont tous leurs membres-way et leurs nœuds disponibles
localement; aucune n'est perdue simplement par une extraction de géométrie.
Toutes les voies membres sont effectivement absentes du graphe conservateur,
et aucune ne figure dans les 415 arêtes sélectionnées. Avant quarantaine,
un graphe sans relations est construit exclusivement pour diagnostic; il n'est
jamais routé ni renvoyé pour usage.

- 3 relations : voie entrante exclue par la politique V4 (dont une relation
  via-way, complexe). 1 interdiction simple : voie sortante exclue.
- 1 interdiction : aucun arc entrant au nœud via du fait du sens unique.
- 1 `no_u_turn` : deux voies distinctes, angle mesuré ~164°, transition
  effectivement absente après quarantaine. Le contrôle historique exige une
  identité des nœuds de retour et refuse donc ce cas. Références sur la
  modélisation OSM : https://wiki.openstreetmap.org/wiki/Relation:restriction
  et https://wiki.openstreetmap.org/wiki/Tag:restriction%3Dno_u_turn .

Ces constats expliquent les rejets et l'absence de passage par les voies
membres. Ils ne constituent pas une résolution réglementaire, une preuve de
complétude ou une validation de terrain. Les six géométries via sont à moins
 de 50 m de la trace (minimum ~6 m; projection locale descriptive et distance
segment-segment). R38H renvoie toujours RESTRICTIONS-UNRESOLVED. Ne pas
conclure que la proximité est sans risque, ni afficher des instructions.

## Nouvelle recherche de boucles sans élargir le graphe

Sur l'union des 7 paquets, 22 relations non résolues. Étude avec un écart
minimal de 50 m entre chaque arête et chaque géométrie via connue : choix
technique conservateur, non une norme de sécurité. Retrait supplémentaire de
246 arêtes, aucune réintégrée; transitions originales obligatoires. Les trois
sommets de départ déclarés restent utilisables pour la recherche: 6 nouvelles
boucles de 6–15 km, deux par sommet. Pour chaque candidat, tentative de
reconstruire la totalité de l'enveloppe avec la même marge R38P et toutes
les relations incidentes. Cinq enveloppes dépassent la couverture disponible.
Une boucle de **8,118 km** est entièrement couverte, liée exactement à V4,
avec **3** relations non résolues (au lieu de 6). R38H la refuse également.
Aucun candidat de cette recherche n'autorise le guidage; recherche bornée,
non exhaustive. Pas de nouveau GPX livré, pas de changement du départ.

Prochaine action : améliorer le traitement explicite des cas exclus et du
no_u_turn avec preuve indépendante, sans lever par simple renommage les
verrous existants; en parallèle, préserver le scénario terrain enrichi avec
capteurs, GPS, lisibilité et son. D63/D68/D69/D74/D75/D77 inchangées; aucune
manipulation demandée. La pente non qualifiée ne bloque pas à elle seule le
guidage GPS. Les documents complets seront réédités à la clôture du module.
