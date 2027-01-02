# Revival Gestion

Application de gestion des membres du ministère : annuaire partagé, nouveaux venus, parrains, présences au culte, parcours d'intégration, cellules de maison, anniversaires, programmes et diffusions WhatsApp.

## Installer l'application
- **Android** : téléchargez `Revival-Gestion.apk` dans la dernière version (onglet *Releases* du dépôt) et ouvrez-le. Autorisez l'installation depuis cette source si le téléphone le demande.
- **iPhone** : ouvrez le lien de l'application dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».
- **Ordinateur** : ouvrez simplement le lien dans Chrome ou Edge.

## Première utilisation
1. À la première ouverture, créez le **compte administrateur** (nom, téléphone, mot de passe).
2. Menu, **Équipe et comptes**, puis « + Compte » pour chaque membre de l'équipe. L'application propose d'envoyer les identifiants par WhatsApp.
3. Menu, **Paramètres** : nom du ministère, indicatif pays, messages.
4. Menu, **Équipe et comptes** : donnez le rôle **Trésorerie** à la personne qui saisit les entrées et les dépenses. Les administrateurs voient les finances en lecture seule ; les autres comptes n'y ont pas accès.
5. Menu, **Formulaire d'accueil** : imprimez le QR code pour l'entrée de l'église.

## Structure
- `www/` : l'application (HTML, CSS, JavaScript), publiée sur GitHub Pages.
- `www/config.js` : adresse du serveur Supabase (clé publique).
- `assets/` et `tools/icones.js` : logo et génération des icônes (`node tools/icones.js chemin/logo.png`).
- `.github/workflows/build.yml` : à chaque modification, publie le site et construit l'APK Android signé.
- Serveur : base Supabase (tables `membres`, `suivis`, `cellules`, `cultes`, `presences`, `programmes`, `envois`, `profiles`, `parametres`, `finances`) avec sécurité par ligne : seuls les comptes validés de l'équipe lisent et modifient les données.
