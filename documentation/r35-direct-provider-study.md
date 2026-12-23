# R35D — Fournisseur direct de secours (étude non active)

23 décembre 2026 — R35B/C conservés. R34Q : réponse écrite COROS non reçue.
Aucun déploiement, accès au téléphone, activité réelle ou changement de
jumelage. Aucune fonction retirée. Le Dura reste la référence d'enregistrement.
Cette étude ne remplace ni le fournisseur réel R32AN ni le contrat R35B.

## Raccordement

L'adaptateur accepte uniquement des exemples synthétiques au format SAMPLE
R32R (journal.mjs). Le champ source correspond au montage expérimental
déclaré, non à une identification matérielle démontrée par SAMPLE. R32AN
projetait déjà les horodatages BLE d'origine vers l'horloge du journal ;
ici une correspondance d'horloge explicite et fictive est obligatoire.
L'heure de réception n'est jamais substituée à celle de la mesure. Aucun
accès aux coordonnées n'est exporté vers le contrat de télémétrie.
Les quatre modes gardent le GPS du téléphone pour la navigation.

| Champ | Source candidate | Disponibilité |
|---|---|---|
| Vitesse instantanée | GPS téléphone | OBSERVED, précision horizontale ≤ 25 m, vitesse positive ≤ 25 m/s, fraîcheur < 2 s (incertitude comprise). Zéro non confirmé par R32 reste absent. |
| Altitude | GPS téléphone | Indicative seulement, idem GPS et précision verticale renseignée > 0 et ≤ 20 m (seuil pilote, non validé physiquement). |
| Fréquence cardiaque | Polar H10 direct | OBSERVED, valeur/timestamp valides, fraîcheur < 2 s. |
| Cadence | Wahoo direct | OBSERVED, valeur/timestamp valides, zéro explicitement confirmé. |
| Pente | Aucune source qualifiée | Toujours indisponible. |
| Autres champs | Non raccordés dans R35D | Disponibles dans le catalogue R35B ; compteurs et agrégats à traiter séparément. |

Une mesure indisponible masque immédiatement le champ sans masquer les
autres sources. Un doublon ne renouvelle ni la fraîcheur ni la réception ;
un conflit au même horodatage masque la mesure. Après une interruption,
les mesures antérieures ou égales à celle-ci ne peuvent rétablir les champs.
La perte de GPS affecte les deux champs GPS, pas les capteurs BLE. Aucune
cible, voix, navigation active, validation physique ou lecture Dura
n'est autorisée par le résultat. Les seuils restent des pilotes.

## Preuves et limites

Les tests unitaires couvrent la projection d'horloge, l'expiration stricte,
l'isolement par champ, le zéro, la précision GPS, les doublons, les conflits,
les interruptions et les garde-fous sur les quatre modes. Ce banc ne mesure
ni la fréquence réelle des notifications BLE, ni la précision GPS, ni la
continuité/reconnexion des appareils ou l'absence de perturbation du Dura.
Les mesures réelles et comparaisons R35C restent requises. D63, D68, D69,
D74, D75, D76 maintenues ; aucune manipulation demandée au cycliste.
