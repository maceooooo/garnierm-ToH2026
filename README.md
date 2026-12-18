# Duel de héros — Tour of Heroes avancé

Application web Angular pour créer et gérer des héros et leurs armes. Les données sont enregistrées dans Firebase Firestore ; les listes et fiches se mettent à jour en temps réel lorsque les données changent.

## Dépôts et démonstration

- **Dépôt GRICAD (IUT)** : [garnierm — r5-real-05](https://gricad-gitlab.univ-grenoble-alpes.fr/iut2-info-stud/2026-s5/r5-real-05/a1/garnierm)
- **Dépôt GitHub** : [maceooooo/garnierm-ToH2026](https://github.com/maceooooo/garnierm-ToH2026)
- **Application déployée sur le serveur de l’IUT** : [http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/](http://iut2-dg-www-etu.u-ga.fr/~garnierm/r5real05/) — l’accès doit être vérifié depuis le réseau de l’IUT ou le VPN.
- **Vidéo de présentation** : [https://youtu.be/B8B6inxkcCk](https://youtu.be/B8B6inxkcCk)

## Fonctionnalités

### Héros

- Page d’accueil avec des liens vers le tableau de bord des favoris, la liste des héros et la liste des armes.
- Tableau de bord des héros favoris et liste de tous les héros. Chaque vue permet d’ouvrir une fiche ou le formulaire de modification ; la liste permet aussi de créer un héros.
- Création et modification dans un même formulaire, avec choix du statut favori. La suppression depuis la fiche demande une confirmation.
- Quatre caractéristiques de base : attaque, esquive, dégâts et points de vie (PV). Chacune doit être au moins égale à 1 et leur somme ne peut pas dépasser 40 points. Le formulaire affiche les points répartis.
- Dans les listes des héros et des favoris, les caractéristiques affichent leur calcul sous le nom, sous la forme « base + bonus » (ou avec les malus). Le total final n’est pas affiché dans cette ligne.
- La fiche d’un héros affiche son statut favori, ses caractéristiques effectives et le détail des bonus et malus des armes équipées. Elle donne accès aux fiches des armes et permet de les détacher après confirmation.

### Armes et équipement

- Liste des armes avec liens vers les fiches et les formulaires de modification ; elle permet aussi de créer une arme et d’ouvrir la fenêtre d’association à un héros.
- La fiche d’une arme affiche ses bonus et les héros qui la portent. Elle permet d’associer l’arme à un héros, de la détacher d’un héros et de modifier ou supprimer l’arme ; la suppression et la dissociation demandent confirmation.
- Création et modification utilisent le même formulaire.
- Une arme fournit quatre bonus : PV, dégâts, attaque et esquive. Chaque bonus est compris entre -5 et 5 et leur somme doit être égale à 0. Le formulaire indique le solde à répartir.
- Les quatre bonus sont visibles dans la liste des armes et dans la fiche de l’arme.
- Les associations peuvent être gérées depuis le formulaire du héros, la liste des armes ou la fiche d’une arme. Les fenêtres d’association permettent de rechercher un élément et masquent les associations déjà en place.
- Le formulaire du héros permet de rechercher et sélectionner des armes, d’évaluer leur effet sur les caractéristiques et d’enregistrer les associations avec le héros.
- L’association ou la dissociation est refusée si elle ferait passer une caractéristique effective du héros sous 1. Les bonus d’une arme équipée ne peuvent pas être modifiés et une arme équipée ne peut pas être supprimée.
- Un héros peut être associé à 499 armes au maximum, limite technique liée aux transactions Firestore. Les opérations qui modifient ensemble les données d’un héros et de ses armes sont effectuées atomiquement lorsque nécessaire ; supprimer un héros dissocie ses armes dans la même transaction.

### Listes et données

- Les listes de héros, d’armes et de favoris peuvent être triées par nom ou caractéristique, en ordre croissant ou décroissant. Le tri des héros utilise les valeurs effectives, bonus d’armes compris.
- La recherche par nom est disponible sur ces listes et peut être effacée sans recharger les données.
- Firestore fournit les listes et les fiches en temps réel. Le chargement initial des listes de héros et d’armes est révélé progressivement ; les instantanés suivants sont appliqués immédiatement.
- Les formulaires utilisent les Signal Forms d’Angular avec validation, et les services revérifient les données avant écriture dans Firestore. Les erreurs de chargement et d’enregistrement sont affichées.
- Les notifications confirment les opérations réussies et signalent les erreurs. Elles expirent après cinq secondes et trois notifications au maximum sont affichées simultanément. Les changements Firestore distants sont reflétés par les vues, mais ne déclenchent pas de notification dédiée.
- La navigation comprend un retour à la page interne précédente, avec une destination de repli quand aucun historique interne n’est disponible. Les liens d’édition permettent de revenir à la page d’origine.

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

Les tests automatisés utilisent Vitest. Le plan combine des tests unitaires des services et règles métier, ainsi que des tests de composants et de navigation. Il vérifie les parcours habituels et les cas limites qui risquent d’entraîner des données invalides, une association incohérente ou un état d’interface trompeur :

- **Héros et formulaire** : chargement par identifiant, création, modification, statut favori et suppression ; rejet d’un nom vide, de caractéristiques inférieures à 1 ou d’un total supérieur à 40 ; acceptation d’une répartition valide inférieure à 40 ; affichage et validation des points.
- **Armes et formulaire** : chargement, création, modification et suppression ; acceptation des bornes -5 et 5 ; rejet des bonus hors limites ou dont la somme n’est pas égale à zéro ; affichage du solde ; compatibilité avec les anciens documents incomplets.
- **Équipement et règles métier** : association et dissociation, opérations répétées sans doublon, recherche et exclusion des héros déjà associés ; rejet d’un changement qui ferait passer une caractéristique effective sous 1 ; refus de modifier les bonus ou supprimer une arme encore équipée ; limite Firestore et gestion des erreurs de transaction.
- **Transactions et cohérence** : création ou mise à jour d’un héros avec ses associations, vérification des armes équipées lors d’une modification des caractéristiques, dissociation des armes lors de la suppression d’un héros et validation des données Firestore invalides.
- **Listes, fiches et affichage** : tri dans les deux sens, y compris selon les statistiques effectives ; recherche par nom ; affichage des bonus, liens entre les héros et les armes, états vides, chargement et erreurs de lecture.
- **Navigation et interactions** : routes des vues et des formulaires, retour à la page d’origine après édition, fenêtres de confirmation, annulation sans écriture et affichage des erreurs d’action.
- **Services transverses** : révélation progressive de l’instantané initial et application immédiate des changements suivants ; expiration indépendante des notifications, limite de trois notifications et effacement ; retour à la page précédente avec route de repli.

Cette couverture automatise les règles métier principales et les interactions sensibles avec Firestore. Elle ne remplace pas une vérification manuelle de l’interface dans un navigateur connecté au projet Firebase de déploiement.

Pour exécuter la suite complète :

```bash
npm test -- --watch=false
```

La suite comprend actuellement **150 tests répartis dans 17 fichiers**. Pour construire l’application de production :

```bash
npm run build
```

Les fichiers de build sont générés dans `dist/`. Le build peut signaler des avertissements de budget pour la taille du bundle initial et de certaines feuilles de style ; les seuils sont configurés dans `angular.json`.

## Utilisation de l’intelligence artificielle

L’IA a occupé une place importante dans le développement. Elle a été utilisée pour analyser le projet, proposer des solutions, modifier du code, préparer des tests et rédiger la documentation. Elle intervenait comme un outil de travail piloté par mes demandes : je précisais les objectifs et les contraintes, puis je relisais les résultats et décidais des changements à conserver.

### Consignes et interactions

Je lui ai demandé de respecter l’architecture et les conventions déjà utilisées, de privilégier des changements ciblés et maintenables, de documenter les choix non évidents, de traiter explicitement les erreurs et de vérifier les changements avec les tests et le build. Pour les évolutions, ma méthode était de demander d’abord l’analyse et un plan, puis de valider ce plan avant l’implémentation. L'IA utilisée est Copilot Chat avec l'abonnement étudiant fournis par GitHub.

Le travail s’est construit par échanges successifs : je donnais une demande, examinais le résultat, puis précisais les ajustements attendus. Par exemple, pour les statistiques dans les listes, j’ai demandé que seul le détail du calcul apparaisse sous le nom du héros, sur une ligne, avec davantage d’espacement et sans afficher le total. Les propositions d’affichage qui ne correspondaient pas à cette préférence ont été ajustées ou annulées.

### Choix et vérification des suggestions

Les suggestions de l’IA n’étaient pas considérées comme des décisions automatiques. Je les retenais, les modifiais ou les écartais selon le besoin, l’architecture et le comportement souhaité. Les fonctionnalités décrites dans ce README correspondent à l’application actuelle. Les changements de code étaient contrôlés par la lecture du diff, les tests automatisés et le build.

### Erreurs repérées et solutions

- Certaines propositions d’interface ne correspondaient pas exactement au résultat souhaité. J’ai précisé le rendu attendu, demandé des corrections et fait annuler les changements qui ne convenaient pas.
- Un contrôle TypeScript a détecté un import `max` inutilisé dans le formulaire du héros. L’import a été supprimé ; le contrôle strict des symboles inutilisés ne signale plus d’erreur.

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
