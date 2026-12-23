# R35E — Compteurs et agrégats locaux partiels (étude non active)

23 décembre 2026. Aucune modification du journal R32R ni du calcul R32V.
Réutilise nativeRollingStep, après le filtre frais de R35D ; un échantillon
répété, périmé, invalide ou séparé par une interruption ne valide pas une
nouvelle portion. Aucun recalcul de parcours ni stockage.

Temps écoulé, temps explicitement en enregistrement, pause et interruption
sont distingués sur les événements START/SAMPLE/PAUSE/INTERRUPT/RESUME/STOP
du banc synthétique. Le temps écoulé ne progresse pas sans nouvel événement ;
un instantané vieux de 2 s (incertitude comprise) devient indisponible.
L'interruption exclut, comme R32R, l'intervalle depuis l'événement précédent.
Le temps actif du compteur COROS n'est pas assimilé à ces compteurs.

Distance des portions roulantes observées, temps de ces portions, moyenne
distance/temps de ces seules portions et maximum des vitesses GPS fraîches
sont statistiques PARTIELLES. La distance complète, le temps total de
roulage, les moyennes/maxima globaux et le dénivelé restent nulls ; la
distance observée n'est pas une borne mathématique certifiée de la distance
réelle. Aucune pente n'est qualifiée. Le GPS de navigation reste indépendant.

R35E ne démontre ni l'équivalence avec l'affichage du Dura, ni la précision
ou couverture du GPS, ni l'autonomie. Le débit réel et la comparaison FIT
sont à mesurer. Aucune consigne sportive, aucune activation et aucune
manipulation demandée au cycliste.
