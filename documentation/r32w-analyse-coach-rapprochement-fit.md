# R32W — Rapport 12 rubriques GPS natif et rapprochement FIT

**Banc descriptif, NON-ACTIVE.** FIT-01/02/03, D70/D71, R32R à V.
Les journaux, les GPX et les fichiers FIT d'origine ne sont jamais modifiés.
Aucun changement des écritures R32U ni de l'inventaire sauvegarde V4.

## Rapport après STOP

Relecture et vérification des empreintes du journal, analyse initiale R32R et
relief R32V réutilisés ; identifiant, tête du journal, source et limites conservés.
Structure complète en 12 rubriques (FIT-01 ; séparation des points + et −) :

1. Résumé : durées distinctes, distance/dénivelé observés vs totaux inconnus,
   provenance native et FIT, météo/ressenti non fournis.
2. Note /10 : non applicable à une sortie libre, aucun objectif fictif.
3. Respect de grille : non applicable, cadence réellement observée et roue libre
   distinctes, aucune cible rétroactive.
4. FC : couverture et valeurs observées par source.
5. Vitesse, VAM par pente : huit classes R32O1, +1 %, 0 %, −1 %, quasi-plat
   signé, lacunes, vitesse descriptive, VAM native non qualifiée.
6. VAM/FC : jamais inventé depuis le journal ; résultat descriptif FIT R23E-V2
   si horloge/portions/FC associées satisfont ses garde-fous.
7. Efficience : comparaison de portions, jamais watt/FTP, efficience
   physiologique ou cadence optimale déduits.
8. Palmarès : pas de record absolu sur historique incomplet. Pour un FIT
   associé, maxima **déclarés** de distance, D+ et durée timer dans le seul
   sous-ensemble fourni, sources et égalités conservées.
9. Points positifs : faits documentés, pas de performance artificielle.
10. Points à travailler : qualité/couverture des données, pas de pénalité sportive
    pour une mesure absente ou une sortie sans objectif.
11. Conclusion provisoire : évidence, limites et prochaine priorité documentaire ;
    pas de prescription/récupération inventée.
12. Courbes : blocs datés sans interpolation des lacunes, valeurs par pente
    et différences de mesures, FIT distinct, pas d'inférence de forme.

Le format est complet, les mesures ne le sont pas nécessairement. Une étude
sportive complète, l'adaptation à l'objectif réel et la qualification de la
pente de chaussée nécessitent les étapes suivantes. Aucune note de zéro pour
une donnée non évaluable.

Comparaisons entre parcours différents : pas d'identité GPS imposée. Comparaison
native/native approximative en présence de 3 blocs/60 s et même classe/nature,
écart de pente moyenne candidate <=0,5 point, altitude moyenne des extrémités
<=150 m et FC moyenne <=5 bpm ; seuils pilotes, non preuve de comparabilité
physiologique. Sinon descriptive seulement. FIT historique original strict
et route peut être comparé descriptivement à FIT ou GPS natif ; méthodes
différentes non équivalentes. Les sources historiques doivent être antérieures
et sans recouvrement/identité binaire ; maximum 12 références et 32 Mio FIT
par appel pilote, pas de limite de longueur de sortie. Catalogue historique
intégral et progression calibrée restent à raccorder. Aucune présentation
descriptive comme preuve de progression/régression physiologique.

## FIT optionnel, sans double compte

Validation réelle CRC/structure et lecture FIT existantes, session unique
cyclisme, conversion UTC époque FIT 1989-12-31, SHA-256 des octets exacts.
Une position GPS d'un tracé identique ne suffit pas : inventaire des journaux
natifs recouvrant la fenêtre UTC, chaque STOP vérifié. Concordance candidate
seulement si route, chrono strict, relevés ordonnés/sans timestamps doubles
ou non valides, recouvrement >=80 % des deux durées, départ/fin <=120 s,
positions uniques simultanées ±2 s sans réutiliser un relevé, >=60 paires,
>=80 % des points des deux séries rapprochés, >=90 % à <=30 m, >=300 m de
distance réellement roulée sur paires concordantes, étendue temporelle
>=80 % du recouvrement. Paramètres pilotes prudents à mesurer en terrain,
ni précision GPS de référence ni preuve absolue d'identité. Lacunes,
ambigüité, type incompatible ou journal non clos = attente (pas de seconde
activité comptée). Une date disjointe permet de distinguer des activités
même sur le même tracé. Pas de modification d'horloge ni de décalage ajusté
pour fabriquer une association. Écarts FC/cadence sur relevés appariés
documentés (moyennes si >=60 paires valides), jamais fusionnés.

Association explicite du SHA exact et seule concordance de tout l'inventaire
natif : FIT source sportive et journal source complémentaire, une seule
activité logique pour ce rapport, pas de somme des deux distances ou durées.
FIT non associé : rapport natif disponible ; FIT en attente ne doit pas
alimenter un deuxième comptage. Pas de dédoublonnage global de l'historique
opérationnel encore : intégration avec catalogue FIT et alternatives à faire.

## Persistance isolée

Base dédiée **fixture exclusivement** (préfixe test), jamais écriture DEVICE,
non inscrite à l'inventaire V4. Rapport dérivé après STOP via wrapper fixture,
et relance explicite si rapport manquant. Écriture atomique et relecture par
recalcul à partir du journal, vérification de la tête, du SHA des octets FIT,
de la concordance et de toutes les rubriques. Index unique SHA du FIT, répétition
exacte idempotente ; variante/conflit refusé sans remplacer l'original.
Les alternatives restent à gérer au catalogue existant. L'échec du rapport
ne supprime pas le STOP sauvegardé. Aucun historique réel, aucun export réel
ni import COROS direct. Reste à intégrer le stockage sauvegardable et la
validation sémantique du snapshot avant exposition de la persistance réelle ;
raccordement UI, intake Android R31G2, sauvegarde R32I et analyse de sortie
avec GPX/guidée restent à qualifier. Les quatre configurations restent
obligatoires.

## Réception terrain

**Sortie extérieure nécessaire : NON** pour R32W (banc de calcul et persistance
isolée). **OUI à programmer** après raccordement intégré : sortie libre GPS
sans GPX et sans objectif avec GPS, Polar et Wahoo réels, terminer/sauver
à l'arrêt, 12 rubriques et source visible, couverture et pentes +1/0/−1 avec
référence indépendante, import facultatif du FIT Dura de la même sortie,
vérification temporelle/spatiale et de l'absence de double comptage,
réimportation exacte, sauvegarde/relecture de la sortie et du lien FIT,
comparaison avec une sortie antérieure sur un autre parcours. Adapter aux
autres configurations avec GPX et parcours proposé. Aucune perte de signal,
déconnexion ou déviation provoquée ; manipulations à l'arrêt ; écran éteint
séparé. Aucun geste téléphone ni téléchargement intermédiaire. R32 non clos :
les trois documents complets et le plan terrain sont présentés à la clôture.
