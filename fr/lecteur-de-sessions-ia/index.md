# Lecteur et caviardeur de sessions IA

Ouvrez un fichier de session, lisez-le comme une conversation, et enregistrez une copie sans les clés, les mots de passe et les noms qu'il contient.

> Ouvrez un fichier de session JSONL de Claude Code ou de Codex et lisez-le comme une conversation. Trouve clés d'API, mots de passe, e-mails et noms, vous laisse vérifier chacun, et enregistre une copie caviardée en JSONL, Markdown ou HTML. Rien n'est envoyé.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/lecteur-de-sessions-ia/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos fichiers de session sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Une session contient plus que la conversation : les fichiers qu'un agent a lus, la sortie de chaque commande, les noms de vos dossiers, et tout ce qui y a été collé. Cette page la lit avec du JavaScript dans cet onglet. Elle n'a aucune fonction réseau d'aucune sorte : la session n'a donc nulle part où aller.

- ✗ Aucun envoi
- ✗ Aucun compte
- ✗ Rien n'en est exécuté
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment partager une session de codage IA sans partager vos clés

1. **Choisissez le fichier de session.** Claude Code les garde sous `~/.claude/projects/` et Codex sous `~/.codex/sessions/`. Chacun est un fichier `.jsonl`.
2. **Parcourez ce qui a été trouvé.** Les clés, les mots de passe, les numéros de carte et d'identité et les adresses e-mail sont cochés pour vous. Les noms, les adresses postales et certains numéros de téléphone sont des suppositions : ils sont signalés comme tels et vous décidez, avec les mots qui entourent chacun sous les yeux.
3. **Lisez la conversation, et ajoutez ce qui a été manqué.** Elle se trouve sous la liste, avec chaque remplacement marqué. Sélectionnez le nom d'un client ou celui d'un projet et retirez-le aussi.
4. **Enregistrez la copie.** En JSONL, pour un programme qui lit des sessions ; en Markdown, pour un ticket ou un document ; ou en une seule page web que tout le monde peut ouvrir. Le fichier d'origine n'est pas modifié.

## La version longue

[Comment partager une session de codage IA sans partager vos secrets](https://abox.tools/fr/guides/partager-une-session-de-codage-ia/): Où Claude Code et Codex gardent les fichiers de session, ce qu'ils contiennent en plus de la conversation, comment en retirer clés, mots de passe et noms avant de les partager, et que faire si une vraie clé s'y trouvait.

## Aussi dans la boîte

- [Caviarder un texte pour l'IA](https://abox.tools/fr/caviarder-un-texte-pour-l-ia/): Remplacez noms, téléphones, adresses e-mail et numéros de compte par des étiquettes avant de coller, puis retransformez les étiquettes en vrais mots dans la réponse.
- [Explorateur de nombres](https://abox.tools/fr/visualiser-des-nombres/): Tapez n'importe quel nombre et regardez-le grandir : une pile de livres, un filet d'eau, un ciel d'étoiles, un tas de sable, un très long comptage.
- [Calculateur de grossissement](https://abox.tools/fr/calculer-le-grossissement/): Tapez les nombres inscrits sur un télescope, des jumelles, un microscope ou une loupe, et voyez ce qu'ils montrent, à l'échelle.
- [Formateur JSON](https://abox.tools/fr/formater-du-json/): JSON, XML, HTML, CSS et YAML, mis en forme ou convertis. Rien n'est collé dans le serveur de quelqu'un d'autre.

## Questions

### Ma session est-elle envoyée quelque part ?

Non. Le fichier est lu par du JavaScript dans cet onglet, et la page n'a aucune fonction réseau d'aucune sorte. Sa `Content-Security-Policy` nomme chaque adresse qu'elle peut contacter, et aucune n'appartient à ce site. Déconnectez-vous d'internet : elle fonctionne toujours.

### Trouvera-t-il tous les secrets ?

Non, et rien de ce qui fonctionne en cherchant des motifs ne le peut. Il reconnaît les clés d'une vingtaine de services à la façon dont elles commencent, les valeurs écrites à côté d'un mot comme `password` ou `token`, les blocs de clé privée, les mots de passe dans des adresses web, et les numéros à chiffre de contrôle. Un mot de passe cité dans une phrase, le nom d'un client, ou un projet que personne n'est censé connaître ressemble à n'importe quel autre mot. C'est pourquoi la conversation est sur la même page que la liste : lisez-la, et ajoutez ce qui a été manqué.

### Quels fichiers de session peut-il ouvrir ?

Les fichiers `.jsonl` qu'écrivent Claude Code et Codex, y compris l'ancienne disposition de Codex, et une simple liste de messages avec un `role` et un `content`, comme l'utilisent la plupart des API de chat. Les enregistrements qu'il ne reconnaît pas sont comptés, gardés dans la copie JSONL, et fouillés comme tout le reste.

### Ne nettoie-t-il que les messages ?

Non. Un fichier de session contient souvent deux fois la même sortie d'outil, une fois dans le message et une fois dans un champ à côté, ainsi que votre dossier de travail et la branche où vous étiez. Chaque chaîne de chaque enregistrement est fouillée et remplacée, que la conversation l'affiche ou non.

### Que deviennent les captures d'écran de la session ?

Elles sont retirées de la copie JSONL sauf si vous décochez la case, et ne sont jamais écrites dans les copies Markdown ou HTML. Une capture peut montrer tout ce qui était sur votre écran, et cette page ne sait pas lire une image pour vérifier. Les blocs de raisonnement chiffrés sont retirés pour la même raison.

### Pourquoi des étiquettes plutôt que des rectangles noirs ?

Parce que la conversation doit garder un sens. La même adresse est `[EMAIL_1]` à chaque fois et une seconde est `[EMAIL_2]` : on peut donc distinguer deux personnes sans savoir qui est l'une ou l'autre.

### J'y ai trouvé une vraie clé. La retirer suffit-il ?

Non. Changez-la auprès de qui l'a émise. Elle a été envoyée à un fournisseur de modèle avec le reste de la conversation et se trouve toujours dans le fichier d'origine sur votre disque, ainsi que dans toute sauvegarde de celui-ci. Une copie propre l'empêche seulement d'aller plus loin.

### Est-ce gratuit, et faut-il un compte ?

C'est gratuit, et il n'y a ni compte, ni connexion, ni période d'essai. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur votre session.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Une transcription est affichée comme du texte, jamais comme une page.** Ce qu'un agent a lu venait de sites web et du code d'autres personnes, et une partie peut être écrite pour agir quand on l'affiche. Tout ce que contient une session est mis sur cette page en simples caractères. Aucun lien n'y est actif, aucune image n'y est chargée, et aucun HTML n'y devient du HTML.
- **La copie enregistrée est fouillée avant de vous être remise.** Après remplacement, le texte terminé est fouillé de nouveau à la recherche de chaque valeur que vous avez cochée. S'il en reste une, la page dit laquelle et n'enregistre rien.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit un caractère de votre session, le nombre d'éléments trouvés ni le nom du fichier. Chaque ligne qui en lit un est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne.** Débranchez le réseau et l'outil est inchangé, parce qu'il n'y a jamais eu d'étape réseau dedans. C'est la preuve la plus simple qui soit.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, `src/redact.js` pour la façon dont chaque chaîne de chaque ligne est fouillée, et `src/shared/sensitive-text.js` pour les motifs eux-mêmes.
