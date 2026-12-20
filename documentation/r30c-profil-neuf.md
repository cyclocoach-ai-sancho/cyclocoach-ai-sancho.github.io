# R30C — restauration dans un profil de fixture neuf (NON-ACTIVE)

R29Z : copie isolée. R30A : reconstruction de schémas. R30B : prévol des
clés automatiques. R30C rapproche l'essai du scénario de perte du téléphone
sans accéder à un profil personnel.

## Prévol réutilisable en lecture seule
- Vérifier les 31 bases et cinq clés d'origine V3, même pour une archive
  ancienne. La présence d'une base existante (même vide), d'une clé locale
  présente ou d'un élément apparenté non qualifié bloque la préparation.
  Ignorer les espaces de fixtures et de candidats déjà identifiés, et ne
  pas ouvrir les autres bases. Vérifier de nouveau l'absence de conflit
  après authentification et lecture intégrale de l'archive.
- Clôture et versions V1/V2/V3 authentifiées ; manifeste, enregistrements,
  cohérence V4, prévol autoIncrement R30B. Calculer une empreinte chaînée
  du snapshot canonique, uniquement pour une comparaison locale
  transitoire, sans conserver le secret ni les données lisibles.
  L'éligibilité au banc n'est jamais une autorisation de restaurer en service.

## Banc de matérialisation, exclusivement fixture
Le script de supplément exige le mode fixture explicite, contexte de
confiance exclusif déclaré et origine HTTP loopback 127.0.0.1. Il n'est
importé par aucune page de l'application. Dans un second profil Chromium
jetable, le banc R30A reconstitue d'abord sous noms temporaires ; après
relecture, la fixture vérifie une nouvelle fois que ses destinations sont
absentes et copie vers les vrais noms inventoriés **dans ce profil de
test seulement**, avec `add` et reconstruction des schémas, sans écrasement.
Restitution des clés locales présentes, y compris les pointeurs fictifs,
puis comparaison de l'empreinte du snapshot complet avec l'archive.
Nouvelle capture comparée après suppression des fixtures/spool et
réouverture du document.

En échec normal, supprimer uniquement les bases effectivement créées par
cette invocation du banc et retirer seulement les clés qu'elle a inscrites
si leur valeur est encore identique ; les données sans lien restent
intactes. Ne pas traiter une suppression bloquée comme un succès. Ce
mécanisme de fixture n'est pas une transaction atomique globale, ne
résiste pas encore à un arrêt forcé du processus et ne constitue pas un
plan de rollback pour un profil personnel concurrent.

## Vérification
Deux contextes Chromium indépendants, données fictives uniquement :
origine source avec historique binaire fictif et réglages, un GPX importé
par le vrai module parcours longs avec progression, un paquet V4 du vrai
catalogue et proposition/choix/association du vrai journal. Archive
chiffrée enregistrée sur disque, sélectionnée dans un profil neuf hors
ligne. Refus de base connue ou inconnue, clé présente et entrée apparue
durant le contrôle ; interruption normale de matérialisation, nettoyage
et préservation des éléments sans lien. Reconstruction complète et
comparaison de l'archive, refus d'une deuxième restauration, réouverture
des adaptateurs réels (GPX original, progression, catalogue V4 et mémoire).
Source initiale intacte, aucun profil utilisateur ouvert.

Limitations : données synthétiques, un sous-ensemble des bases
opérationnelles, pas de qualification métier de toutes les archives
historiques ni du fonctionnement Android, stockage, RAM ou autonomie.
Le script de fixture lit un magasin à la fois en mémoire ; pas de
garantie de budget. Un véritable restaurateur à l'origine dédiée exige
encore journal persistant, barrage de démarrage face à une restauration
incomplète, stratégie de reprise après arrêt réel et confirmation
distincte sur téléphone. A27-09 reste ouvert. D68/D69 et test terrain
R29A5 inchangés.
