# Sécurité de JARVIS

- Le microphone n'est activé qu'après une action de l'utilisateur et l'état d'écoute est affiché.
- Les commandes locales doivent rester dans une liste blanche explicite.
- Ne pas exécuter de texte dicté directement dans le Terminal, AppleScript ou un shell.
- Les suppressions, envois, achats, installations et changements de sécurité nécessitent une confirmation explicite.
- Une confirmation vocale doit être limitée à l'action décrite, expirer rapidement et être annulée si la commande change.
- Ne jamais stocker de clé API dans le dépôt, les journaux ou les fichiers versionnés.
- Les fonctions de contrôle à distance et d'accès aux fichiers doivent être désactivables.
