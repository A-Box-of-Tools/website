# Comment partager une session de codage IA sans partager vos secrets

Quelqu'un vous a demandé la transcription d'une session avec un agent de codage. Le fichier est sur votre disque, il est facile à envoyer, et il contient bien plus que la conversation. Voici ce qu'il y a dedans, comment obtenir une copie propre, et ce qu'une copie propre ne répare pas.

[Ouvrir Lecteur et caviardeur de sessions IA](https://abox.tools/fr/lecteur-de-sessions-ia/): Ouvrez un fichier de session, lisez-le comme une conversation, et enregistrez une copie sans les clés, les mots de passe et les noms qu'il contient.

Dernière mise à jour 28 décembre 2026

## La réponse courte

Ouvrez le fichier dans le [Lecteur et caviardeur de sessions IA](https://abox.tools/fr/lecteur-de-sessions-ia/), parcourez la liste de ce qu'il a trouvé, lisez la conversation pour y repérer ce qu'il ne pouvait pas savoir, et enregistrez la copie. Envoyez la copie. Si une vraie clé s'y trouvait, changez aussi cette clé.

## Trouver le fichier

Claude Code écrit un fichier par session sous `~/.claude/projects/`, dans un dossier qui porte le nom du dossier où vous travailliez, les barres obliques changées en tirets. Codex les écrit sous `~/.codex/sessions/`, classés par années, mois et jours. Les deux sont des `.jsonl` : un enregistrement par ligne, ajouté au fil de la session. Le fichier le plus récent est généralement celui qu'il vous faut.

Ces dossiers commencent par un point, une fenêtre de sélection de fichiers peut donc ne pas les montrer. Saisissez le chemin dans son champ de nom, ou appuyez sur `Cmd`+`Shift`+`.` sur un Mac pour afficher les dossiers cachés.

## Ce qu'il contient en plus de la conversation

- **Chaque fichier que l'agent a lu**, en entier, tel qu'il était au moment de la lecture. S'il a regardé `.env` pour voir comment quelque chose était configuré, le contenu de `.env` est dans la session.
- **La sortie de chaque commande**, y compris celles que vous n'avez pas regardées. Les listes de variables d'environnement, les lignes de base de données et les traces d'erreur contenant une adresse atterrissent toutes ici.
- **Vos dossiers.** Un chemin comme `/Users/your.name/clients/their-name/` dit qui vous êtes et pour qui vous travaillez, sur presque chaque ligne.
- **Des doubles.** La sortie d'un outil est souvent enregistrée deux fois, une fois comme message et une fois dans un champ à côté. Un nettoyage à la main dans un éditeur de texte tend à trouver la première.
- **Des images.** Une capture d'écran que vous avez collée est stockée dans le fichier, et montre tout ce qui était à l'écran.

## Parcourir la liste

![La liste de ce qui a été trouvé dans la session d'exemple, regroupée en clés d'API, mots de passe, adresses e-mail, numéros de téléphone, noms et noms de compte, chacun avec une case à cocher et les mots qui l'entourent.](https://abox.tools/screens/share-an-ai-coding-session/found.webp)

Ce que révèle la session d'exemple. Une supposition est signalée comme telle, et n'est pas cochée pour vous.

Ce qui peut être reconnu avec certitude, ou presque, est coché au départ : une clé qui commence comme commencent celles de son émetteur, une valeur à côté du mot `password`, un numéro de carte dont le chiffre de contrôle est juste. Ce qui est seulement probable est signalé comme une supposition et vous est laissé. Les noms sont toujours des suppositions, parce que rien dans l'orthographe d'un mot ne dit que c'est le nom de quelqu'un.

Cocher une valeur la retire partout, et pas seulement là où elle a été repérée. Un mot de passe de base de données trouvé dans un fichier de réglages disparaît aussi du message d'erreur quarante lignes plus loin.

## Ce que vous seul pouvez trouver

Aucun motif ne sait que le nom d'un projet est confidentiel, que « le bureau de Leeds » désigne un client, ou que le mot de passe a été donné dans une phrase sans l'expression « mot de passe ». Lisez la conversation une fois en entier. Quand vous voyez quelque chose, sélectionnez-le et appuyez sur « Retirer ma sélection ».

Activez ensuite « Afficher avec les remplacements faits » et parcourez-la de nouveau, à la place de la personne qui la recevra. Ce qui est à l'écran est ce qui sera dans le fichier.

![La conversation d'exemple avec des étiquettes comme SECRET_1, EMAIL_1 et USER_1 là où se trouvaient la clé, l'adresse et le nom de compte.](https://abox.tools/screens/share-an-ai-coding-session/replaced.webp)

La même valeur porte la même étiquette à chaque fois : la conversation peut donc toujours être suivie.

## Dans quel format enregistrer

Choisissez **JSONL** quand un programme doit le lire : un rapport de bug pour ceux qui font l'agent, ou un script à vous. Chaque enregistrement est gardé et seules les valeurs que vous avez cochées ont changé. Choisissez **Markdown** pour un ticket ou un document, et **une page web** pour quelqu'un qui veut simplement la lire. Ces deux-là ne contiennent que ce que la page est réglée pour afficher : une longue session raccourcit donc beaucoup une fois les appels d'outils désactivés.

## S'il y avait une vraie clé dedans

Changez-la, auprès de qui l'a émise, que vous partagiez la session ou non. Elle a déjà été envoyée à l'entreprise qui fait tourner le modèle avec la conversation, et elle se trouve toujours dans le fichier d'origine et dans toute sauvegarde de votre dossier personnel. La retirer d'une copie l'empêche d'aller plus loin. Seule une nouvelle clé rend l'ancienne inutile.

## Pourquoi ne pas la coller dans une visionneuse en ligne

Parce que le fichier qui vous inquiète est justement celui que vous enverriez. L'outil proposé ici est une page de JavaScript qui lit le fichier sur votre propre machine, et il fonctionne réseau débranché. Voyez [Est-il sûr de coller du texte dans un outil en ligne ?](https://abox.tools/fr/guides/est-il-sur-de-coller-du-texte-dans-un-outil-en-ligne/) pour savoir comment vérifier une telle affirmation plutôt que d'y croire.
