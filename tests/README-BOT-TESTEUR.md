# Bot testeur des boutons

Le bot est lancé automatiquement à chaque modification des fichiers principaux, chaque lundi et à la demande depuis GitHub Actions.

## Ce qu'il vérifie

- L'ouverture du site et la connexion des comptes de test configurés.
- Les boutons de navigation accessibles à chaque rôle.
- Le chargement de chaque page (titre et contenu non vides).
- Les boutons visibles et activés dans chaque page.
- Les erreurs JavaScript de la page et de la console.
- Un rapport JSON et un rapport Markdown sont conservés comme artefacts GitHub Actions pendant 14 jours.

Les boutons pouvant créer, modifier, envoyer, publier ou supprimer des données sont recensés mais jamais cliqués automatiquement. Cela évite de modifier de vrais comptes ou dossiers.

## Tester tous les rôles

Créer des comptes de test dédiés dans la madrassah, un par rôle à vérifier. Ne jamais utiliser le compte personnel Super Admin ni un compte réel d'élève.

Dans GitHub, ouvrir **Settings → Secrets and variables → Actions → New repository secret** et créer le secret :

`MADINA_TEST_ACCOUNTS_JSON`

Valeur attendue (remplacer les exemples par les identifiants des comptes de test) :

```json
[
  { "role": "Élève", "identifier": "test-eleve", "password": "MOT_DE_PASSE_DE_TEST" },
  { "role": "Parent", "identifier": "test-parent", "password": "MOT_DE_PASSE_DE_TEST" },
  { "role": "Prof", "identifier": "test-prof", "password": "MOT_DE_PASSE_DE_TEST" },
  { "role": "Directeur", "identifier": "test-directeur", "password": "MOT_DE_PASSE_DE_TEST" },
  { "role": "Super Admin", "identifier": "test-admin", "password": "MOT_DE_PASSE_DE_TEST" },
  { "role": "Testeur", "identifier": "test-testeur", "password": "MOT_DE_PASSE_DE_TEST" }
]
```

Ne pas envoyer les mots de passe dans une conversation ni les écrire dans le dépôt. Le bot n'enregistre jamais les mots de passe dans ses rapports.

Sans ce secret, le bot teste seulement la page publique et le parcours de connexion visible. Les espaces privés ne sont alors pas considérés comme testés.

## Lancer manuellement

Dans le dépôt GitHub : **Actions → Bot testeur des boutons → Run workflow**.

Télécharger l'artefact **rapport-bot-testeur** pour consulter les résultats détaillés.
