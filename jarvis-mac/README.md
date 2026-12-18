# J.A.R.V.I.S. pour macOS

Application native macOS (Apple Silicon et Intel) : activation vocale « Jarvis », bouton pour parler, réponse vocale et premières commandes locales.

## État
Prototype de départ. Il ne contrôle pas encore tout le Mac et ne doit pas être considéré comme un assistant autonome complet. Les commandes disponibles sont volontairement limitées à une liste sûre.

## Prérequis
- macOS 13 ou ultérieur
- Xcode 15 ou ultérieur
- Microphone et reconnaissance vocale autorisés dans Réglages Système

## Ouvrir
Ouvrir `Jarvis.xcodeproj` dans Xcode, sélectionner la cible Jarvis et lancer l'application.

## Sécurité
Les commandes ordinaires autorisées sont exécutées sans confirmation. Les actions sensibles (suppression, envoi, achat, installation, modification de sécurité) ne sont pas encore implémentées : elles devront exiger une confirmation vocale explicite et une vérification anti-erreur. JARVIS ne reçoit pas un accès illimité au Terminal.

## IA en ligne
Le prototype est préparé pour recevoir un fournisseur d'IA, mais aucune clé API n'est intégrée au code. Ne jamais publier une clé secrète dans GitHub. L'intégration en ligne et un véritable modèle local hors connexion seront ajoutés après configuration sécurisée.
