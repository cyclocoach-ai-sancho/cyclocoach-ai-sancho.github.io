# R32AA — Écran de préparation GPX, MNT et quatre configurations

**BANC LOCAL NON-ACTIVE, en lecture seule.** Distinct de R32Y et R32J. Origine
loopback sécurisée et contexte supérieur obligatoires ; l'origine publique
reste verrouillée. Aucun lancement, GPS, capteur, cadence cible, consigne
sportive, guidage ou écriture de journal/rapport/GPX. Ressources vérifiées
par empreinte et cache exact, preuve MessageChannel du SW ; pas de réseau
pendant l'analyse.

## Écran à l'arrêt
- Une seule action principale utilisable à chaque étape ; annulation distincte
  et effacement des références en mémoire. Les deux modes d'entraînement
  demandent un fichier JSON du plan sous le contrat R32O2 : identité, révision,
  objectif, vitesse de référence, critères distance/durée/D+ bornés, autres
  critères strictement supportés. Empreinte du fichier, refus des champs
  inconnus et critères absents ; émission réelle par le coach **non attestée**.
  Le moteur de prescription réel et la production automatique du plan ne sont
  pas raccordés par ce banc ; aucun objectif ou critère inventé.
- Mode parcours coach : inventaire des paquets R29A5 générés, sélection
  explicite, relecture identité/cache/géométrie par le lecteur existant.
  Aucun nouveau paquet généré ici ; la relecture du paquet **ne valide pas
  sa correspondance routière** (carte, V4, intersections et restrictions à
  qualifier séparément). La géométrie candidate reste distincte.
- Mode GPX soumis au plan : sélection de plusieurs originaux, empreinte exacte,
  dédoublonnage des fichiers identiques, choix explicite d'un élément par
  fichier multi-item, comparaison R32Z à critères communs, abstention si
  données, critères ou égalité non départagée. Profil géométrique complet
  n'est pas validation d'un entraînement, ni autorisation de navigation.
- Sortie libre GPX : un original, un élément explicite, profil descriptif,
  pas de note/grille/objectif. Un profil absent est inconnu, pas plat. Affiche
  distance, couverture altitude/pente, D+/D− totaux seulement si complets,
  sous-ensembles observés, huit classes + inconnue, +1/0/−1 et quasi-plat signé.
  Le choix retenu en fin de revue est **en mémoire**, non enregistré, non
  routable et non utilisé comme activité réalisée.
- Sortie libre GPS sans GPX : inventaire STOP du banc R32Y, garde de
  récupération V5 et bail commun, lecture exacte du journal. MNT seulement
  sur géométrie roulée observée, indépendant du GPS. Rapport déjà présent
  relu via R32X, y compris FIT associé sans remplacement ; si absent, aperçu
  12 rubriques non sauvegardé (sans FIT/historique). Aucun STOP = opération
  d'enregistrement R32Y requise ; ne crée ni activité ni rapport ici.

## Réception des données altimétriques
- File.arrayBuffer de chaque sélection **initié immédiatement** avant preuve
  cache/bail ; mémoire de travail seulement, pas d'OPFS en clair, aucune
  requête externe. Limites pilotes 12 GPX / 40 Mio cumulés / 20 Mio par GPX,
  plan 32 Kio, 6 TIFF / 96 Mio cumulés / 24 Mio par TIFF. Annulation sans
  écriture ni modification des sources. Ne garantit pas les ressources
  mémoire Android ni le fournisseur de documents sur fichiers lourds ;
  pas de limite kilométrique globale. Import progressif/sélection de zones
  à travailler pour longue distance et bikepacking.
- Facultatif : manifeste R32Z ou catalogue sources.json R20D déclaré, SHA-256
  attendu fourni séparément, contrôle des noms et du jeu exact de dalles.
  Conversion du catalogue R20D **après** contrôle des octets du manifeste,
  sans utiliser les URL contenues. Dalles vérifiées par empreinte/format.
  Pas d'attestation de provenance, acquisition, datum vertical, chaussée.
  L'absence de MNT ne doit pas faire croire à une pente plate. Ne pas
  remplacer un relevé GPX complet.
- Chemin de lecture R20D réel essayé en privé (5 dalles originales,
  20 000 000 cellules, 80 002 565 octets ; les empreintes des fichiers
  concordent avec le manifeste archivé). Aucun fichier ou référence
  localisée publiée. Le SHA du manifeste doit être disponible séparément
  pour une utilisation réelle ; interface de préparation des sources à
  rendre plus simple avant livraison Android. Fichier ZIP historique non
  ouvert par l'écran ; sélection après extraction locale.

## Essais et limites
Banc Chromium isolé 360 px, rechargement hors connexion, scénarios avec
fichiers synthétiques et base DEVICE temporaire, preuves consignées dans
R32K ; pas de GPS/BLE physique, MNT réel via le sélecteur Android, plan réel,
historique utilisateur, persistance du choix, intégration active ni précision
de chaussée démontrés. Le banc n'intègre pas encore le suivi en sortie d'un
GPX/parcours choisi, ni son association durable au journal et au rapport.
À faire : plan effectivement produit par le coach, préparation locale MNT
et parcours pour une vraie sortie, session avec identité du parcours,
comparaison profil prévu/observé, analyse sportive et historique, protocole
Android. R32 non clos ; D69 requis à sa clôture.

**Sortie extérieure nécessaire : NON** pour R32AA (préparation et relecture
des fichiers/rapports à l'arrêt). **OUI pour l'assemblage** : préparer les
quatre configurations à l'arrêt, choisir une sortie réelle à suivre
(éventuellement plusieurs sorties séparées), confronter +1/0/−1 % à référence
indépendante, GPS/FC/cadence, STOP et rapport, FIT facultatif non dupliqué,
comparaisons de parcours différents, sauvegarde vérifiée et restauration
isolée à l'arrêt. Aucune déconnexion/déviation provoquée, écran éteint séparé,
GPS habituel et règles de circulation prioritaires. Aucun geste téléphone
ni téléchargement intermédiaire maintenant.
