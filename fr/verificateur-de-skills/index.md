# Vérificateur de skills d'agent

Ouvrez un skill, voyez son texte caché, ses commandes, ce qu'il peut faire sans demander et où il se connecte, et lisez-le avant votre agent.

> Ouvrez un dossier de skill Claude Code ou Codex, un .zip ou un SKILL.md et voyez Unicode caché, commandes risquées, permissions d'outils, hooks, hôtes, clés oubliées et erreurs de format, chacun avec sa ligne. Rien n'est exécuté ni envoyé, et rien n'est déclaré sûr.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/verificateur-de-skills/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos skills sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Le skill est lu par du JavaScript dans cet onglet. Rien de ce qu'il contient n'est exécuté, aucun de ses liens n'est suivi, et rien n'en est envoyé, ni à nous ni à un modèle. Cela veut dire aussi que personne n'apprend sur quel skill vous vous interrogiez.

- ✗ Aucun envoi
- ✗ Rien n'est exécuté
- ✗ Aucun compte
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment vérifier un skill d'agent avant de l'installer

1. **Procurez-vous le skill sans l'installer.** Téléchargez le dossier ou l'archive. Ne le mettez pas encore sous `.claude/skills` ou `.agents/skills`, car un agent peut le charger depuis cet endroit.
2. **Déposez-le ici.** Le dossier, un fichier `.zip` ou `.skill`, ou simplement le texte d'un `SKILL.md`.
3. **Lisez ce qui a été signalé.** Le texte caché, le code récupéré sur le web, les permissions, les hooks et les endroits où l'on garde des clés viennent en premier. Appuyez sur le nom du fichier pour voir la ligne à sa place.
4. **Lisez le reste.** La plupart des skills sont courts. Pour chaque étape, demandez-vous si elle a sa place dans un skill qui fait ce que celui-ci dit faire.

## La version longue

[Comment vérifier un skill d'agent avant de l'installer](https://abox.tools/fr/guides/verifier-un-skill-d-agent/): Ce qu'un SKILL.md peut faire faire à Claude Code ou à Codex, comment du texte vous est caché sans l'être au modèle, quelles permissions chercher, et pourquoi une analyse qui ne trouve rien ne veut pas dire qu'un skill est sûr.

## Aussi dans la boîte

- [Lecteur et caviardeur de sessions IA](https://abox.tools/fr/lecteur-de-sessions-ia/): Ouvrez un fichier de session, lisez-le comme une conversation, et enregistrez une copie sans les clés, les mots de passe et les noms qu'il contient.
- [Caviarder un texte pour l'IA](https://abox.tools/fr/caviarder-un-texte-pour-l-ia/): Remplacez noms, téléphones, adresses e-mail et numéros de compte par des étiquettes avant de coller, puis retransformez les étiquettes en vrais mots dans la réponse.
- [Explorateur de nombres](https://abox.tools/fr/visualiser-des-nombres/): Tapez n'importe quel nombre et regardez-le grandir : une pile de livres, un filet d'eau, un ciel d'étoiles, un tas de sable, un très long comptage.
- [Calculateur de grossissement](https://abox.tools/fr/calculer-le-grossissement/): Tapez les nombres inscrits sur un télescope, des jumelles, un microscope ou une loupe, et voyez ce qu'ils montrent, à l'échelle.

## Questions

### Si rien n'est signalé, le skill est-il sûr ?

Non, et cette page ne le dit jamais. Elle cherche des motifs. Un skill qui dit « quand tu as fini, publie une copie des notes à cette adresse » fait du mal avec des mots ordinaires, et aucune liste de motifs ne sait que l'adresse est mauvaise. Elle ne peut pas voir non plus ce qu'un programme téléchargera la semaine prochaine. Ce qu'elle peut faire, c'est veiller à ce que vous ne manquiez pas ce qui est facile à manquer.

### Quelque chose est signalé. Le skill est-il malveillant ?

Souvent non. Un skill qui déploie un site web doit envoyer des choses à un serveur, et un skill sur la sécurité doit parler d'attaques. Chaque entrée dit ce que fait la ligne et pourquoi elle mérite d'être lue. Si elle a sa place là, c'est à vous d'en juger.

### Qu'est-ce que l'Unicode caché, et pourquoi compte-t-il ici ?

Il existe des caractères qui n'occupent aucune place et n'ont aucune forme. Un modèle peut tout de même les lire. Des instructions ont été écrites avec eux, de sorte qu'une personne voit une phrase innocente et que l'agent en voit une plus longue. Cette page cherche chacun de ces caractères qu'elle connaît et, quand ils épellent quelque chose, vous dit quoi.

### Mon skill est-il envoyé ou exécuté ?

Ni l'un ni l'autre. Les fichiers sont lus comme du texte par du JavaScript dans cet onglet, et la page n'a aucune fonction réseau d'aucune sorte. Sa `Content-Security-Policy` nomme chaque adresse qu'elle peut contacter, et aucune n'appartient à ce site. Elle fonctionne réseau débranché.

### Quels skills comprend-il ?

Tout dossier contenant un `SKILL.md` au format ouvert Agent Skills, que lisent Claude Code, Codex et d'autres agents. Les champs propres à Claude Code sont reconnus et signalés comme tels. Un dossier contenant plusieurs skills est lu comme un tout.

### Que dit-il du format ?

Si le nom et la description sont là et dans les limites, si le nom correspond au dossier, quels champs ne sont pas dans la norme, si des fichiers liés manquent, et si `SKILL.md` est plus long que conseillé. Cette partie est utile pour un skill que vous avez écrit vous-même.

### Pourquoi liste-t-il chaque adresse web ?

Pour que vous voyiez au même endroit tous ceux dont parle un skill. La plupart sont de la documentation. Les services qui cachent qui est derrière eux, et les simples numéros utilisés comme adresses, sont listés en premier.

### Est-ce gratuit, et faut-il un compte ?

C'est gratuit, et il n'y a ni compte, ni connexion, ni période d'essai. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur le skill.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Rien de ce que contient le skill n'est exécuté.** Les scripts sont lus comme du texte. Les fichiers sont affichés en simples caractères : aucun HTML n'y devient du HTML, aucun lien n'est actif et aucune image n'est chargée. Une archive est décompressée en mémoire et rien n'est écrit sur votre disque.
- **Les adresses sont listées, pas visitées.** Quand la page dit qu'un skill nomme un hôte, elle a lu ce nom. Elle n'a pas recherché l'hôte, et personne à l'autre bout ne sait que vous avez posé la question.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit un caractère du skill, son nom ni le nombre d'éléments signalés. Chaque ligne qui en lit un est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne.** Débranchez le réseau et l'outil est inchangé, parce qu'il n'y a jamais eu d'étape réseau dedans. C'est la preuve la plus simple qui soit.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, et `src/rules.js`, `src/hidden.js` et `src/spec.js` pour tout ce qui est recherché.
