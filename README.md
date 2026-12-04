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

## Déploiement manuel sur le serveur de l’IUT

Depuis la branche `projet`, avec un arbre de travail propre et connecté au réseau de l’IUT ou au VPN, lancez :

```bash
npm run deploy:iut
```

Le script construit l’application avec le bon `base-href`, crée le dossier distant s’il n’existe pas, transfère le contenu de `browser/` avec `rsync`, puis ouvre une session SSH interactive dans `public_html/r5real05`. Dans cette session, exécutez `setup-public-html`, puis `exit`. Le mot de passe SSH est demandé par le terminal et n’est pas stocké dans le projet. Le script refuse les branches autres que `projet` et les modifications locales non commitées. Utilisez `git pushdeploy` pour pousser les commits avant de lancer le déploiement.

Le login par défaut est `garnierm`. Pour le remplacer ponctuellement, définissez `IUT_LOGIN` avant la commande, par exemple `IUT_LOGIN=monlogin npm run deploy:iut`.

Un alias Git global distinct de `pushall` peut pousser sur GitHub et GitLab, puis déployer uniquement si les deux pushes réussissent :

```bash
git config --global alias.pushdeploy '!git pushall && npm run deploy:iut'
```

Après configuration, lancez `git pushdeploy` depuis la branche `projet`. Le déploiement s’exécute sur votre ordinateur ; celui-ci doit donc pouvoir joindre le serveur SSH de transit. Les fichiers sont copiés sans suppression des autres fichiers présents dans le dossier distant.
