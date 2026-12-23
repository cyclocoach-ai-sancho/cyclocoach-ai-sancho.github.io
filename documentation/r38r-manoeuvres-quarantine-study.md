# R38R — étude de manœuvres sur la trace privée exacte (NON-ACTIVE)

23 décembre 2026. Suite R38Q, sans modification de V4, R32Q, R38H, R38M,
du banc scellé R38O ou des restrictions présentes. Objectif : déterminer
si une étude de guidage est possible sur la trace réellement enracinée
au départ déclaré, sans confondre simulation et autorisation physique.

## Méthode

Trois fichiers sous `supplement/` : `r38r-quarantine-study.mjs`,
`r38r-quarantine-study-lib.mjs`, `r38r-quarantine-study.test.mjs`.
Ce sont des outils de travail local, jamais chargés par le banc de sortie.
Lecture du paquet exact R38P conservé en privé; R32Q confirme 414 transitions
et R38H renvoie toujours RESTRICTIONS-UNRESOLVED, zéro candidat strict.
Le graphe V4 complet conserve ses six relations non résolues. Pour chacune,
recalcul indépendant du rejet; vérification de l'absence de **toutes** ses
voies membres dans le graphe admis et dans la trace. Toutes leurs géométries,
et non seulement le via, deviennent des zones d'exclusion de l'étude.
Une voie réintroduite, un membre absent ou un décompte divergent arrête l'étude.

Le calcul C45 historique est exercé séparément, hors moteur actif, sur les
mêmes données intégrales. Les intersections/bifurcations sont contrôlées
avec la même référence indépendante R38L : GDAL/PROJ Lambert93, angle sur
20 m de chaque côté (25–155°), concordance de côté et sommet à 8 m près,
transition V4 et autre branche admissible réelle dans le graphe. Différence
maximale de projection GDAL contre la fonction locale inférieure à 1 mm.
On écarte les rond-points de ce contrôle (pas de nouvelle référence pour
leurs sorties). On exige sur toute la fenêtre de 150 m avant et 30 m après
la manœuvre une distance de 50 m au moins de chaque segment de membre
quarantainé. Segments de trace entiers contrôlés même à cheval sur la fenêtre,
d'où sur-exclusion possible. Ces valeurs sont des choix d'étude prudents,
non une norme de sécurité. Ni source exhaustive ni signalisation prouvée.

## Résultat exact

- Trace de 8,501 km R38P, six restrictions inchangées; zéro candidat strict.
- 6 événements géométriques C45 : 5 corroborés pour **étude**, 1 type non
  couvert par le contrôle indépendant (rond-point). 7 ambiguïtés et 38
  rejets de rond-point relevés par le moteur local (ce dernier décompte
  concerne le jeu de voirie, pas 38 rond-points parcourus).
- 5 fenêtres sur 5 passent les critères de distance de l'étude. Le moteur
  de priorité historique sur une horloge idéale de progression (20 km/h,
  échantillon de chainage toutes les 2 s) produit 10 intentions présentes
  au catalogue Antoine : 5 approches, 5 imminentes, pas de doublon.
  Aucun GPS réel ni fictif injectable dans ce script, aucun décodeur audio,
  aucune voix jouée : ce n'est pas le rejeu R38M complet.
- 12/12 tests : 6 nouveaux (intersections géométriques, exclusion sur
  fenêtre entière, absence de géométrie, réintroduction/voie sélectionnée,
  refus côté/angle/transition/branche/rond-point, limites) et 6 anciens
  contrôles R38H inchangés. Aucun élargissement de ses autorisations.
- Toutes les sorties ont `navigationAuthorized=false`, `voiceAllowed=false`,
  `cadenceTarget=null`. Le dossier de résultats détaillés reste privé.

## Suite pour le 25 décembre

Il est maintenant possible d'évaluer après la sortie les manœuvres de cette
trace si le GPS observé permet une correspondance, sans annoncer que le
parcours est guidé. Prochaine priorité : une chaîne unique observation
sur terrain + rejeu des GPS captés après STOP (comparaison avec événements
attendus, refus et latences), et l'intégration physique du banc sur Android.
Ne pas imposer de parcours ou détour non validé, ne pas annoncer un virage
réel en cours de roulage tant que le verrou de qualité n'est pas levé.
Conserver capteurs directs, test visibilité, bip et messages autorisés,
GPS/hors ligne, FIT distinct, diagnostic Dura seulement facultatif à l'arrêt
selon R38E. Aucune nouvelle manipulation maintenant. D63/D68/D69/D74/D75/D77
et A27 restent inchangés; aucun livrable intermédiaire.
