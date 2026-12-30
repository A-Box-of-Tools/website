# Caviarder un texte pour l'IA

Remplacez noms, téléphones, adresses e-mail et numéros de compte par des étiquettes avant de coller, puis retransformez les étiquettes en vrais mots dans la réponse.

> Remplacez noms, numéros de téléphone, e-mails, adresses et numéros de compte par des étiquettes comme [NAME_1] avant de coller un texte dans ChatGPT, Claude ou DeepSeek, puis collez la réponse pour rétablir les vrais mots. Dans votre navigateur, sans envoi.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/caviarder-un-texte-pour-l-ia/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos textes sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Cette page existe pour empêcher un nom d'arriver sur le serveur de quelqu'un d'autre : ce serait une mauvaise plaisanterie qu'elle en envoie un au nôtre. Votre texte est fouillé par du JavaScript dans cet onglet. Il n'y a là aucune fonction réseau, aucun modèle derrière, et aucune copie conservée quand vous le fermez.

- ✗ Aucun envoi
- ✗ Aucun compte
- ✗ Aucun modèle en jeu
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment utiliser ChatGPT sans lui donner les coordonnées de personne

1. **Collez votre texte.** Un e-mail, une clause de contrat, un ticket d'assistance, une ligne de tableur. Ou déposez un fichier texte.
2. **Vérifiez la liste, et lisez le texte propre.** Au départ, tout ce qui a été trouvé est remplacé. Décochez ce que l'IA a besoin de savoir, et ajoutez ce qui a été manqué : saisissez-le, ou sélectionnez-le dans le texte propre.
3. **Copiez-le dans l'IA.** Une ligne à la fin demande au modèle de laisser les étiquettes telles quelles. Gardez cet onglet ouvert.
4. **Collez la réponse ici.** Les étiquettes redeviennent les vrais mots, et chacun est marqué pour que vous voyiez ce qui a été mis où. Pour une deuxième question, changez le texte du haut : la même personne garde la même étiquette.

## La version longue

[Comment coller un texte dans une IA sans lui donner les noms](https://abox.tools/fr/guides/coller-un-texte-dans-une-ia-sans-les-noms/): Comment remplacer noms, numéros de téléphone et numéros de compte par des étiquettes avant d'interroger ChatGPT, Claude ou DeepSeek, comment retrouver les vrais mots dans la réponse, et ce qu'un outil ne peut pas retirer à votre place.

## Aussi dans la boîte

- [Explorateur de nombres](https://abox.tools/fr/visualiser-des-nombres/): Tapez n'importe quel nombre et regardez-le grandir : une pile de livres, un filet d'eau, un ciel d'étoiles, un tas de sable, un très long comptage.
- [Calculateur de grossissement](https://abox.tools/fr/calculer-le-grossissement/): Tapez les nombres inscrits sur un télescope, des jumelles, un microscope ou une loupe, et voyez ce qu'ils montrent, à l'échelle.
- [Formateur JSON](https://abox.tools/fr/formater-du-json/): JSON, XML, HTML, CSS et YAML, mis en forme ou convertis. Rien n'est collé dans le serveur de quelqu'un d'autre.
- [Convertisseur YAML vers JSON](https://abox.tools/fr/convertir-du-yaml-en-json/): Les deux sens, et il dit ce que chacun coûte. Rien de tout cela n'est collé dans le serveur de quelqu'un d'autre.

## Questions

### Mon texte est-il envoyé quelque part ?

Non. Il est fouillé par du JavaScript dans cet onglet, et la page n'a aucune fonction réseau d'aucune sorte. Sa `Content-Security-Policy` nomme chaque adresse qu'elle peut contacter, et aucune n'appartient à ce site. Déconnectez-vous d'internet : elle fonctionne toujours.

### Trouvera-t-il tous les noms ?

Non. Il cherche des motifs, et rien dans les lettres d'un nom ne dit que c'en est un. Il trouve un nom après un titre de civilité, une formule d'appel, une signature ou un intitulé comme `Name:`, et en chinois après des mots comme 姓名 ou avant 先生. Ces indices n'existent qu'en anglais et en chinois. Dans toute autre langue, y compris en français, les noms et les adresses sont manqués : ajoutez-les vous-même. Un nom au milieu d'une phrase est généralement manqué. Les numéros à la forme fixe, comme les cartes, les comptes bancaires, les numéros d'identité, ainsi que les adresses e-mail, sont trouvés bien plus sûrement. Lisez le texte propre avant de le copier.

### Pourquoi des étiquettes, et pas simplement des blancs ?

Parce que le modèle doit savoir qui est qui. Si une lettre parle d'un locataire et d'un propriétaire, deux blancs en font une seule personne, alors que `[NAME_1]` et `[NAME_2]` les distinguent. Ce sont aussi les étiquettes qui permettent de rétablir la réponse.

### Et si l'IA modifie une étiquette ?

Les modèles les déforment parfois un peu. Cette page reconnaît une étiquette sans ses crochets, avec des crochets chinois, en minuscules, ou avec une barre oblique inverse devant le tiret bas. Si la réponse contient une étiquette qui n'a jamais été attribuée, la page le dit et n'y touche pas.

### Puis-je poser une deuxième question sur les mêmes personnes ?

Oui. Changez le texte de l'étape 1. Une valeur copiée une fois garde son étiquette jusqu'à ce que vous fermiez l'onglet ou appuyiez sur « Tout recommencer », et elle est retrouvée dans le nouveau texte où qu'elle soit.

### Et si je ferme l'onglet avant l'arrivée de la réponse ?

Les étiquettes sont perdues, sauf si vous les avez enregistrées. Sous la réponse, un bouton les écrit dans un fichier et un autre rouvre ce fichier. Il contient tout ce que vous avez retiré : traitez-le comme l'original.

### Le texte est-il anonyme ensuite ?

Pas nécessairement. « Le maire d'une petite ville qui a démissionné en mai » désigne une seule personne, sans aucun nom dans la phrase. Cette page retire des détails ; savoir si ce qui reste désigne encore quelqu'un est à vous d'en juger et, pour un travail soumis à un règlement ou à une loi, à la personne qui en est responsable.

### Est-ce gratuit, et faut-il un compte ?

C'est gratuit, et il n'y a ni compte, ni connexion, ni période d'essai. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur votre texte.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **La liste de qui est qui ne quitte jamais l'onglet.** Ce que représente chaque étiquette est gardé en mémoire, et fermer l'onglet l'oublie. Ce n'est écrit quelque part que si vous appuyez sur « Enregistrer les étiquettes », et alors seulement dans un fichier sur votre propre disque.
- **Ce que vous collez ailleurs dépend de cet ailleurs.** Cette page retire les détails. Ce que le service d'IA fait du texte qui reste est une affaire entre vous et lui, et une histoire peut désigner quelqu'un même une fois tous les noms retirés.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit un caractère de votre texte ni le nombre d'éléments trouvés. Chaque ligne qui le lit est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne.** Débranchez le réseau et l'outil est inchangé, parce qu'il n'y a jamais eu d'étape réseau dedans. C'est la preuve la plus simple qui soit.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, `src/labels.js` pour la façon dont une étiquette est attribuée et dont la réponse retrouve ses mots, et `src/shared/sensitive-text.js` pour les motifs eux-mêmes.
