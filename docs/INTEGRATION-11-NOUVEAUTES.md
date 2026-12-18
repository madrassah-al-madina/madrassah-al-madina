# Intégration des 11 nouveautés — Madrassah Al Madina

## Objectif et règle de sécurité

Cette intégration est préparée sur la branche `feature/11-nouveautes-madrassah`, séparée de `main`. Aucun fichier existant, aucune donnée Supabase et aucun déploiement public ne sont modifiés par cette première étape.

Les nouveautés doivent être ajoutées comme modules isolés. Les pages existantes (authentification, Coran, quiz, notes, présences, messagerie, documents, mosquées, annuaire halal et PWA) restent inchangées tant que les tests de non-régression ne sont pas verts.

## Modules et intégration prévue

| Module | Réutilisation / données | Accès prévu |
|---|---|---|
| Cartes mémoire | Paquets de cartes pédagogiques, cartes recto-verso, progression de révision. Contenu géré par l'équipe pédagogique; progression individuelle. | Élève; création/attribution par enseignant et direction. |
| Défi du jour | Une question ou activité datée, réponse et résultat par élève. Une seule tentative comptabilisée selon la règle définie. | Élève; publication par enseignant/direction. |
| Mon évolution | Agrégation des notes, moyennes pondérées, présences et leçons déjà enregistrées. Ne pas dupliquer ces données. | Élève et parent lié; enseignant pour les élèves de ses classes. |
| Journal des parents | Vue chronologique des informations déjà publiées : notes, leçons, absences/retards, observations autorisées et annonces. | Parent lié uniquement; équipe scolaire selon ses autorisations. |
| Calendrier | Événements de la madrassah, dates de cours, examens et échéances. Fuseau horaire `Indian/Reunion`. | Consultation selon rôle/classe; gestion par enseignant/direction. |
| Appel rapide | Interface simplifiée au-dessus du système de présences existant; réutiliser les mêmes statuts et règles de classe. | Enseignant affecté à la classe, direction. |
| Bulletins PDF | Génération à partir des notes et coefficients existants, période sélectionnée, identité de l'élève et logo validé. Aperçu avant impression/téléchargement. | Parent lié, élève si autorisé, enseignant et direction selon période. |
| Statistiques | Agrégats calculés depuis les tables existantes; aucune exposition des données individuelles hors périmètre. | Direction et Super administrateur; enseignant limité à ses classes. |
| Calendrier islamique | Affichage des mois et dates hijri avec source/méthode clairement indiquée; dates religieuses locales à confirmer par la madrassah. Ne pas présenter une date estimée comme officielle. | Tous les comptes connectés; édition des annonces par direction. |
| Espace événements | Annonces, événements, inscriptions et pièces jointes si nécessaires. Publication et archivage contrôlés. | Lecture selon audience; création/modération par enseignants autorisés et direction. |
| Mes bonnes actions | Objectifs personnels (lecture, douas, comportement, entraide) et suivi privé choisi par l'élève. Pas de classement public ni de notation religieuse. | Élève; consultation parentale uniquement si le produit et les règles de confidentialité le prévoient explicitement. |

## Règles d'accès

- Toujours vérifier le rôle et l'identité côté base de données (RLS), pas seulement masquer un bouton dans l'interface.
- Un parent ne voit que les enfants reliés à son compte via la relation parent-enfant existante.
- Un enseignant ne voit et ne modifie que les classes qui lui sont affectées.
- La direction conserve ses droits de gestion scolaire; le Super administrateur conserve les droits techniques.
- Le rôle Testeur garde les permissions de test prévues, sans recevoir de droits d'administration.
- Ne jamais rendre publiques les notes, coordonnées, observations ou informations familiales.
- Les données personnelles des élèves ne doivent pas être placées dans le stockage local du navigateur comme source de vérité.

## Architecture technique proposée

1. Ajouter un fichier autonome `nouveautes.js` et une feuille `nouveautes.css`; ne pas réécrire les gros fichiers historiques `app.js` et `school.js` pour chaque module.
2. Enregistrer les nouvelles routes dans un registre dédié, puis raccorder les entrées de navigation après validation des permissions.
3. Réutiliser les tables scolaires existantes pour notes, présences, leçons, profils et liens familiaux.
4. Ajouter des migrations Supabase versionnées uniquement après audit du schéma réel et rédaction des politiques RLS. Tables candidates à valider : cartes/paquets, tentatives de défi, événements/calendrier, objectifs personnels.
5. Pour les PDF, produire le document côté navigateur à partir des données déjà autorisées; vérifier le rendu A4, l'impression et les caractères français/arabe.
6. Ajouter les nouveaux fichiers au cache PWA seulement après validation du mode hors ligne et incrémenter la version du cache dans une modification dédiée.
7. Ne jamais modifier les secrets, clés, fonctions d'authentification ou règles d'accès existantes sans audit et tests spécifiques.

## Ordre de réalisation

- **Étape 0 — Préparation (ce document)** : périmètre, réutilisation des données, rôles, critères de sécurité.
- **Étape 1 — Socle UI non destructif** : registre de modules, navigation selon rôle, styles isolés et états de chargement/erreur.
- **Étape 2 — Modules pédagogiques** : Cartes mémoire, Défi du jour, Mes bonnes actions.
- **Étape 3 — Vie scolaire** : Mon évolution, Journal des parents, Calendrier, Appel rapide.
- **Étape 4 — Documents et pilotage** : Bulletins PDF, Statistiques.
- **Étape 5 — Vie de la madrassah** : Calendrier islamique, Espace événements.
- **Étape 6 — Sécurité et publication** : migrations/RLS, tests multi-rôles, tests navigateur, tests PWA/hors ligne, revue et publication séparée.

## Critères obligatoires avant publication

- Aucun échec des workflows existants (syntaxe, navigateur Chromium/WebKit, smoke tests, analyse de sécurité).
- Tests des accès Élève, Parent, Enseignant, Directeur, Super administrateur et Testeur avec comptes de test dédiés configurés comme secrets GitHub; aucun mot de passe dans le dépôt.
- Vérification qu'un parent ne peut pas consulter un autre enfant et qu'un enseignant ne peut pas accéder à une classe non affectée.
- Vérification que les notes, présences, messages, Coran, quiz, boutons de navigation, connexion persistante et mises à jour PWA continuent de fonctionner.
- Vérification PDF sur ordinateur et mobile, et vérification hors ligne des seules ressources annoncées comme disponibles hors ligne.
- Déploiement uniquement après revue du diff et validation des tests.

## Statut

Préparation réalisée sur une branche dédiée. Les 11 modules ne sont pas encore activés dans le site public. Les étapes suivantes nécessitent l'audit détaillé du schéma Supabase et la réalisation progressive des modules.
