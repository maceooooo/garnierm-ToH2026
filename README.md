# Duel de héros

Application web Angular permettant de créer et gérer des héros et des armes pour un jeu de duel. Les données sont stockées dans Firebase Firestore et les changements reçus de la base sont affichés en temps réel.

## Fonctionnalités

- Tableau de bord affichant tous les héros favoris, triés par nom.
- Liste des héros et liste des armes, avec accès à leur fiche et à leur formulaire de création ou de modification.
- Fiches détaillées des héros et des armes.
- Création, modification et suppression des héros et des armes, avec confirmation avant suppression.
- Répartition des caractéristiques d’un héros : attaque, esquive, dégâts et points de vie. Chaque caractéristique vaut au moins 1 point, la somme ne dépasse pas 40 points et le formulaire indique les points répartis.
- Répartition des bonus d’une arme sur les mêmes caractéristiques : chaque bonus est compris entre -5 et 5 et la somme doit être égale à 0. Le formulaire indique le solde restant pour équilibrer les bonus.
- Association et dissociation des armes aux héros. Une opération est refusée si elle ferait passer une caractéristique effective du héros sous 1.
- Affichage des statistiques du héros avec le détail des bonus ou malus apportés par les armes équipées.
- Affichage des quatre bonus de chaque arme dans la liste des armes, avec les icônes de caractéristiques.
- Tri des héros favoris, des listes de héros et des armes par nom ou caractéristique, dans les deux sens ; les statistiques des héros tiennent compte des armes équipées.
- Recherche des héros, armes et favoris par nom depuis les vues de liste.
- Recherche d’armes dans le formulaire du héros, avec prévisualisation des statistiques finales et validation avant l’enregistrement.
- Enregistrement atomique du héros et de ses nouvelles armes ; la suppression d’un héros dissocie ses armes dans la même transaction.
- Suppression d’une arme équipée refusée jusqu’à sa dissociation. Un héros peut être associé à 499 armes au maximum pour respecter les limites des transactions Firestore.
- Recherche d’un héros disponible lors de l’association d’une arme.
- Mise à jour des listes et des fiches à la réception des changements Firestore.

## Prérequis

- Node.js compatible avec Angular 22 (Node.js 22.12 ou ultérieur est recommandé).
- npm 11.
- Un projet Firebase avec Firestore configuré et des règles permettant les opérations nécessaires à l’application.

La configuration cliente Firebase se trouve dans `src/environments/environment.ts`. Pour utiliser votre propre projet Firebase, renseignez-y les paramètres de l’application Web Firebase et vérifiez que les règles Firestore protègent les données selon votre contexte. La configuration cliente ne remplace pas les règles d’accès Firestore.

## Installation et lancement en local

À la racine du dépôt, installez les dépendances :

```bash
npm ci
```

Lancez le serveur de développement :

```bash
npm start
```

Ouvrez ensuite [http://localhost:4200/](http://localhost:4200/). Le serveur recharge l’application après les changements de fichiers.

## Vérifications

Exécuter les tests unitaires :

```bash
npm test -- --watch=false
```

Construire l’application :

```bash
npm run build
```

Les fichiers de build sont générés dans `dist/`.

## Déploiement sur le serveur de l’IUT

Le déploiement s’exécute depuis votre ordinateur, pas depuis GitLab. Il faut être connecté au réseau de l’IUT ou au VPN, et disposer de `ssh`, `ssh-copy-id` et `rsync`.

### Préparer l’authentification SSH (une seule fois)

Une clé SSH permet au script de se connecter sans saisir le mot de passe IUT à chaque transfert. Vérifiez d’abord si vous avez déjà une paire de clés. La clé publique se termine par `.pub`; ne partagez et ne copiez jamais la clé privée, qui porte le même nom sans cette extension.

```bash
ls -l ~/.ssh/id_ed25519 ~/.ssh/id_ed25519.pub
```

Si les fichiers existent, vous pouvez réutiliser cette clé. Sinon, créez-en une :

```bash
ssh-keygen -t ed25519 -C "deploiement-iut"
```

Acceptez le chemin proposé (`~/.ssh/id_ed25519`). Une phrase secrète protège la clé privée ; si vous en définissez une, votre système ou votre agent SSH peut vous la demander.

Installez la clé **publique** sur le serveur :

```bash
ssh-copy-id -i ~/.ssh/id_ed25519.pub garnierm@iut2-dg-transit.u-ga.fr
```

Cette étape demande votre mot de passe IUT. Testez ensuite la connexion par clé, en désactivant l’authentification par mot de passe pour vérifier que la clé fonctionne vraiment :

```bash
ssh -o PreferredAuthentications=publickey -o PasswordAuthentication=no garnierm@iut2-dg-transit.u-ga.fr 'echo SSH_KEY_OK'
```

La commande doit afficher `SSH_KEY_OK`. Si une phrase secrète de clé est demandée, ce n’est pas le mot de passe IUT.

### Déployer une version

Depuis la branche `projet`, avec un arbre de travail propre, lancez :

```bash
npm run deploy:iut
```

Le script vérifie la branche et l’absence de modifications non commitées, puis :

1. construit la version de production avec le chemin `/~garnierm/r5real05/` ;
2. crée `public_html/r5real05` sur le serveur de transit s’il n’existe pas ;
3. transfère les fichiers de `dist/garnierm-ToH2026/browser/` avec `rsync` ;
4. lance `setup-public-html` à distance dans un shell de connexion, pour appliquer les permissions Apache requises ;
5. affiche l’adresse du site : [http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/](http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/).

La commande `setup-public-html` s’exécute à chaque déploiement. Le transfert ne supprime pas les fichiers supplémentaires déjà présents dans le dossier distant. Pour utiliser un autre login IUT, définissez `IUT_LOGIN` pour cette commande, par exemple `IUT_LOGIN=monlogin npm run deploy:iut`.

### Pousser puis déployer avec un alias Git

L’alias `pushall` pousse déjà vers GitHub et GitLab. Un alias distinct `pushdeploy` enchaîne ces deux pushes, puis démarre le déploiement seulement s’ils ont réussi :

```bash
git config --global alias.pushdeploy '!git pushall && npm run deploy:iut'
```

Configurez-le une seule fois, puis lancez `git pushdeploy` depuis la branche `projet`. Le script de déploiement refusera de continuer si vous êtes sur une autre branche ou si des modifications ne sont pas commitées. Votre ordinateur doit rester connecté au réseau de l’IUT ou au VPN et pouvoir joindre `iut2-dg-transit.u-ga.fr` sur le port SSH 22. Aucun mot de passe ni clé privée n’est enregistré dans le dépôt.
