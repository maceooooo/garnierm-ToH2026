# Duel de héros — Tour of Heroes avancé

Application web Angular pour créer et gérer les héros et leurs armes dans un jeu de duel. Les données sont enregistrées dans Firebase Firestore ; les listes et fiches s’actualisent à la réception de changements en temps réel.

## Dépôts et démonstration

- **Dépôt GRICAD (IUT)** : [garnierm — r5-real-05](https://gricad-gitlab.univ-grenoble-alpes.fr/iut2-info-stud/2026-s5/r5-real-05/a1/garnierm)
- **Dépôt GitHub** : [maceooooo/garnierm-ToH2026](https://github.com/maceooooo/garnierm-ToH2026)
- **Application déployée sur le serveur de l’IUT** : [http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/](http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/) — l’accès doit être vérifié depuis le réseau de l’IUT ou le VPN.
- **Vidéo de présentation avec voix off** : à ajouter ici après sa publication.

## Fonctionnalités

### Héros

- Tableau de bord des héros favoris.
- Liste de tous les héros, avec accès aux fiches et aux formulaires de création ou de modification.
- Création, modification et suppression avec confirmation.
- Quatre caractéristiques de base : attaque, esquive, dégâts et points de vie (PV). Chacune doit être au moins égale à 1 et leur somme ne peut pas dépasser 40 points. Le formulaire affiche les points répartis.
- Dans les listes des héros et des favoris, les caractéristiques affichent leur calcul sous le nom, sous la forme « base + bonus » (ou avec les malus). Le total final n’est pas affiché dans cette ligne.
- La fiche d’un héros affiche ses caractéristiques effectives et le détail des bonus et malus des armes équipées.

### Armes et équipement

- Liste des armes, fiches détaillées, création, modification et suppression avec confirmation.
- Une arme fournit quatre bonus : PV, dégâts, attaque et esquive. Chaque bonus est compris entre -5 et 5 et leur somme doit être égale à 0. Le formulaire indique le solde à répartir.
- Les quatre bonus sont visibles dans la liste des armes et dans la fiche de l’arme.
- Association et dissociation des armes depuis les formulaires et les fiches concernés. Une association est refusée si elle fait passer une caractéristique effective du héros sous 1.
- Les bonus d’une arme équipée ne peuvent pas être modifiés et une arme équipée ne peut pas être supprimée. Un héros peut être associé à 499 armes au maximum, afin de respecter les limites des transactions Firestore.
- Le formulaire du héros permet de rechercher des armes, de prévisualiser les caractéristiques résultantes et de confirmer les associations au moment d’enregistrer.
- Les créations et modifications liées à l’équipement sont enregistrées de façon atomique lorsque nécessaire ; supprimer un héros dissocie ses armes dans la même transaction.

### Listes et données

- Tri par nom ou caractéristique, dans les deux sens. Le tri statistique des héros tient compte des bonus des armes équipées.
- Recherche par nom, directement dans les listes de héros, d’armes et de favoris.
- Les listes et fiches reflètent les changements Firestore en temps réel.
- Les listes initiales de héros et d’armes sont révélées progressivement ; les mises à jour suivantes sont appliquées immédiatement.
- Les formulaires utilisent les Signal Forms d’Angular avec validation, et les services valident aussi les données avant écriture dans Firestore.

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

## Tests et plan de test

Les tests automatisés sont écrits avec Vitest et couvrent les principaux comportements et règles métier. Le plan ci-dessous décrit les scénarios vérifiés dans la suite :

- **Héros et formulaires** : création, lecture, modification, suppression, nom vide, statistiques entières d’au moins 1, total maximal de 40, répartition inférieure à 40, compteur de points et erreurs de sauvegarde.
- **Armes et formulaires** : création, lecture, modification, suppression, limites de bonus de -5 à 5, somme des bonus égale à zéro, solde restant, champs manquants d’anciennes armes et protection des bonus pendant l’équipement.
- **Associations** : ajout et retrait d’armes, associations idempotentes, exclusion des héros déjà équipés dans la fenêtre d’association, refus si une caractéristique effective passe sous 1, confirmation et erreurs de transaction.
- **Calculs et affichage** : agrégation des bonus de toutes les armes équipées, calcul base + bonus/malus, icônes, liens entre les listes et les fiches, états sans arme ou sans héros associé.
- **Listes** : tri par nom et par caractéristiques dans les deux sens, prise en compte des statistiques effectives des héros, recherche insensible à la casse, états vides, chargement progressif et gestion des erreurs Firestore.
- **Navigation et interface** : résolution des routes, destinations de retour après édition, confirmations de suppression/dissociation et durée de vie des messages de notification.
- **Services Firestore** : mapping des documents, identifiants générés, validation des données lues ou écrites, écritures atomiques et erreurs métier.

Pour exécuter la suite complète :

```bash
npm test -- --watch=false
```

La suite comprend actuellement **150 tests répartis dans 17 fichiers**. Pour construire l’application de production :

```bash
npm run build
```

Les fichiers de build sont générés dans `dist/`. Le build peut signaler des avertissements de budget pour la taille du bundle initial et de certaines feuilles de style ; les seuils sont configurés dans `angular.json`.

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
