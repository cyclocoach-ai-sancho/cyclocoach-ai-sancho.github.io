# R30B — qualification des clés automatiques (NON-ACTIVE)

R30A a préservé les clés enregistrées et les schémas, sans promettre la
position historique du générateur autoIncrement. Audit lexical des
déclarations métier présentes dans ce dépôt : une seule création avec
autoIncrement:true, `cyclocoach-route-choice-memory-v4-v1/events`.
Les autres occurrences sont des lecteurs de schémas, codecs/restaurateurs
génériques ou fixtures. Ce constat ne qualifie pas les anciens navigateurs,
des schémas dynamiques ni d'autres origines ; le manifeste réel fait foi.

Le journal V4 n'expose pas la clé numérique d'événement à l'utilisateur ou
comme identifiant métier : l'identité est celle de la proposition, de son
empreinte, du FIT associé. Les opérations du module ajoutent les événements
dans la même transaction que l'état de la proposition ; aucune fonction de
suppression d'événement n'est proposée. Le rejeu V4 existant vérifie les
événements et l'état final.

## Prévol de restauration, sans écriture sur les sources
- `assessSelectedArchiveAutoIncrement` sélectionne V1/V2/V3 par clôture
  authentifiée, vérifie intégralement le manifeste et les lignes, analyse les
  magasins déclarés autoIncrement et nettoie le spool avant le résultat.
- Pour le journal V4, exiger le schéma exact, le rejeu sémantique et une
  séquence de clés 1..N. Qualifier **l'ordre logique d'ajout**; jamais la
  position historique précise du générateur. Gaps : statut REVIEW. Un
  ancien magasin autoIncrement non qualifié ou une preuve de rejeu absente
  reste REVIEW. L'export et la restauration isolée existants ne sont pas
  bloqués; le résultat ne permet pas une restauration opérationnelle ni
  une activation.
- Ne pas sonder le générateur du navigateur personnel par une écriture,
  même si une transaction pourrait être annulée. La qualification se fait
  en lecture seule de l'archive.

## Banc Chromium isolé
Créer le vrai journal V4 avec trois événements fictifs, vérifier l'effet
d'une allocation annulée sur une référence de fixture, exporter le journal
et qualifier ses clés. Reconstituer via R30A et appeler le vrai adaptateur
pour ajouter trois événements; comparer les valeurs et clés avec la
référence, vérifier le rejeu et supprimer la branche de test volontairement
modifiée sans émettre une preuve de copie inchangée. Comparer les sources
avant et après cette qualification.

Contre-exemple essentiel, uniquement sur une source fictive : ajouter et
supprimer une clé numérique élevée dans une transaction validée. La
capture binaire reste identique avant l'ajout métier suivant, mais le
générateur peut reprendre au-dessus de la clé disparue. Le banc vérifie
la divergence réelle, le statut REVIEW du journal devenu non contigu
et le refus de qualifier un magasin historique autoIncrement inconnu.
La présence de clés contiguës ne prouve donc pas l'absence de suppressions
en dehors de l'adaptateur ni la prochaine clé exacte.

Ne pas prétendre avoir résolu la position historique pour un export V1/V2/V3.
Le journal de l'application est qualifié pour son ordre logique sous
l'hypothèse append-only et le comportement testé sur Chromium. Une
restauration en service demanderait une confirmation séparée et une
qualification réelle des schémas et adaptateurs concernés, Android inclus.
Aucune activation, aucun changement de test terrain R29A5, D68/D69.
