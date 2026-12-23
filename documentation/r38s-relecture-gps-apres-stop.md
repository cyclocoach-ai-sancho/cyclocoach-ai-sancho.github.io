# R38S — rejeu du journal GPS après STOP, étude directionnelle (NON-ACTIVE)

23 décembre 2026. Réemploi du journal natif R32R, de l'observateur R32N,
de la priorité C45/R38M, de R32Q et de l'étude privée R38R. Le banc scellé
R38O, les anciens moteurs, le verrou R38H et la chaîne FIT restent inchangés.
Ce contrôle est rétrospectif, pas une seconde collecte ni une navigation.

## Implémentation

`native-activity/r38s/stopped-study.mjs` exige le journal complet vérifié
par chaînage et état STOPPED, la recette privée R38R avec empreinte attendue
conservée séparément, trace/manifeste/révision exacts et liaison R32Q
recalculée. R38H doit toujours refuser avec zéro candidat strict. La recette
contient seulement les événements corroborés pour étude de R38R et les
segments de toutes les géométries membres quarantainées. Aucune recette
n'est publiée avec le dépôt. Une empreinte confirme l'identité des octets,
pas leur authenticité physique ou une autorisation de circulation.

`read-only-study.mjs` reprend le modèle R32AK : choix explicite de la
comparaison privée à l'arrêt, bail commun du banc terrain, deux lectures du
STOP vérifié (même tête avant/après), visibilité, aucun accès en écriture.
Ne lie pas le contexte enregistré à la trace candidate par simple proximité.
Aucun chemin fourni au recorder. Aucun écran/son simulé depuis ce module,
aucun FIT lu comme source temps réel. Rapport agrégé sans coordonnées,
sans identifiant ou chronologie absolue : fenêtres 150 m observées, intentions
approche/imminence, passage projeté corroboré, distance d'annonce et temps
relatif au passage quand observé. Un passage non observé demeure inconnu.

Qualité GPS : identifiant temporel distinct, accuracy <=8 m, fraîcheur <=4 s,
projection non ambiguë à <=8 m, absence de saut, écart des risques >=50 m
majoré de l'incertitude pour point et segment de mouvement. Seuils hérités
ou prudents non validés physiquement. Deux déplacements corroborés sur
baselines <=4 s; attente si réception à 1 Hz et déplacement inférieur à 8 m
(raison : à 20 km/h, ~5,6 m/s). Pas de fabrication de fixes, ni de départ
imposé. Doublons exacts ignorés, doublons contradictoires réinitialisent la
corroboration, pause/reprise et coupure réinitialisent la continuité. Compteur
par événement; jamais de doublon d'intention. Un passage est une estimation
sur la progression corroborée, pas une constatation physique du carrefour.

## Résultat ciblé sur trace R38P

`supplement/r38s-stopped-study-private.mjs` génère de vrais objets de journal
chaînés, provenance FIXTURE, le long de la trace privée exacte. 9 scénarios :
- Fixes simulés 1 s (1532) et 2 s (766), doublons exacts, pause/reprise :
  5/5 fenêtres, 5 approches, 5 imminentes, 5 passages projetés dans chacun.
- 766 doublons contradictoires, GPS immobile, départ ailleurs, GPS ancien,
  GPS imprécis : zéro intention dans chacune de ces cinq situations.
- 107 refus proches des géométries quarantainées à 1 Hz; 54 à 2 s.
- 6 refus ciblés (journal altéré, sans STOP, mauvais scellement, absence
  accord, revue hors arrêt, journal changé entre les deux lectures).
  Adaptateur vérifié avec bail simulé, deux lectures, relâchement sur erreur.

`supplement/r38s-browser-private.mjs` préparé pour exercer le même contrôle en
Chromium hors connexion après import modules. Tentative locale échouée au
lancement : `/usr/bin/chromium` est un lanceur dont le binaire
`/usr/lib/chromium/chromium` manque. Aucun résultat navigateur R38S n'est
revendiqué. Le résultat réel Chromium R38O antérieur reste acquis pour son
propre périmètre, pas transféré à R38S.

## Suite

Assembler la relecture dans un nouveau banc local dérivé, sans casser R38O,
et vérifier réception navigateur exacte (CI avec fixture non privée si
nécessaire); ensuite vérifier réception Android à l'arrêt, préparation de
vendredi et protocole simple. L'utilisateur n'a pas à fournir un second GPS,
ni à faire une seconde sortie, ni à exporter un journal en clair. L'adaptateur
est prêt à être intégré mais n'est pas encore raccordé à l'interface ni à la
relecture d'archive CCFT : ces opérations ne sont pas déclarées disponibles.
Le FIT reste analyse d'après-sortie. Aucun guidage réel autorisé; aucun
changement d'adresse, retrait de fonction ou manipulation demandée.
D63/D68/D69/D74/D75/D77 et A27 inchangés. Tous résultats privés conservés.
