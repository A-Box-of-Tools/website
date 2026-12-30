# Vérificateur de Content Credentials

Lisez la fiche signée que portent certaines images : qui l'a signée, si une IA a servi, et si quelque chose a changé depuis. Votre image reste sur votre appareil.

> Vérifiez les Content Credentials d'une image dans votre navigateur : qui l'a signée, si la fiche dit qu'une IA l'a faite, et si elle a été modifiée depuis. La signature est comparée à la liste de confiance C2PA. Aucun envoi.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/verifier-les-content-credentials/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos images sont **traités dans votre navigateur**. Aucun envoi pour traitement.

L'image est lue et sa signature vérifiée dans cet onglet, par la bibliothèque du projet C2PA lui-même. La liste des signataires approuvés fait partie de la page : personne n'est donc interrogé sur votre image. La bibliothèque pèse environ 4,5 Mo et n'est chargée que lorsqu'une image a des Content Credentials à vérifier.

- ✗ Aucun envoi
- ✗ Aucune supposition
- ✗ Aucun compte
- ✓ Vérifie la signature
- ✓ Code ouvert

## Comment vérifier les Content Credentials d'une image

1. **Procurez-vous le fichier d'origine.** Demandez le fichier lui-même, ou téléchargez-le là où il a été publié en premier. Une capture d'écran n'a jamais de Content Credentials.
2. **Déposez-le sur la page.** JPEG, PNG, WebP, AVIF, HEIC, TIFF ou GIF.
3. **Lisez la réponse, puis qui l'a signée.** Une fiche vaut ce que vaut son signataire. La page dit si le signataire figure sur la liste de confiance C2PA.
4. **Suivez l'historique.** Chaque programme qui a signé l'image est listé avec ce qu'il dit avoir fait, du plus ancien au plus récent.

## La version longue

[Comment savoir si une image a été faite avec une IA](https://abox.tools/fr/guides/savoir-si-une-image-est-faite-par-une-ia/): Quoi essayer, dans quel ordre, et ce que vaut chaque réponse : les Content Credentials, les notes laissées dans le fichier, la recherche de la première copie, et pourquoi le pourcentage d'un détecteur d'IA n'est pas une preuve.

## Aussi dans la boîte

- [Visionneuse DICOM](https://abox.tools/fr/visionneuse-dicom/): Scanner, IRM, radio et échographie, avec le fenêtrage, l'en-tête et les mesures.
- [Image en ICO](https://abox.tools/fr/creer-un-favicon/): Une image en entrée. Toutes les tailles qu'un navigateur, Windows ou un Mac réclame, en sortie.
- [Image en data URI](https://abox.tools/fr/image-en-base64/): L'image entière en une ligne de texte. À coller directement dans du CSS ou du HTML.
- [SVG en image](https://abox.tools/fr/convertir-svg-en-png/): Vous donnez la taille. Un vectoriel n'en a aucune à perdre.

## Questions

### Cet outil peut-il me dire si une image a été faite avec une IA ?

Seulement si le fichier le dit. Certains générateurs d'IA signent leurs images et écrivent dans la fiche qu'une IA les a faites, et cette page lit cela. Si le fichier ne dit rien, cette page ne sait pas, et vous le dit. Elle ne regarde pas l'image pour deviner.

### Que sont les Content Credentials ?

Une fiche signée à l'intérieur d'un fichier, conforme à une norme ouverte appelée C2PA. Elle dit quel programme a fait l'image, ce qu'on lui a fait et qui l'a signée. Si l'image est modifiée ensuite, la signature ne correspond plus, et cela se voit.

### Pourquoi mon image faite par une IA n'affiche-t-elle pas de Content Credentials ?

Beaucoup de générateurs n'en ajoutent pas. Chez ceux qui le font, ils se perdent facilement : une capture d'écran n'en a pas, et beaucoup de sites web et de messageries fabriquent un nouveau fichier plus petit et les laissent de côté. Essayez le fichier tel que vous l'avez téléchargé la première fois.

### Que signifie « le signataire n'est pas sur la liste » ?

L'image n'a pas changé depuis sa signature, mais personne ne s'est porté garant du signataire. N'importe qui peut fabriquer un certificat portant n'importe quel nom. Il peut aussi s'agir d'une vraie entreprise dont les images plus anciennes ont été signées avant l'existence de cette liste.

### Peut-on falsifier des Content Credentials ?

La fiche ne peut pas être modifiée sans casser la signature. Mais elle peut être retirée, et un signataire peut écrire quelque chose de faux. Quelqu'un peut aussi photographier un écran avec un appareil qui signe ses images. Une fiche valide vous dit qui affirme quelque chose. Le croire ou non, c'est à vous de voir.

### Trouve-t-il les filigranes invisibles comme SynthID ?

Non. Ceux-là sont cachés dans l'image elle-même, et seule l'entreprise qui les a faits peut les chercher. Cette page lit la fiche enregistrée à côté de l'image.

### Trouve-t-il d'autres traces d'IA ?

Deux, quand il n'y a pas de Content Credentials : une note normalisée qui dit qu'une IA a servi, et les réglages que les programmes Stable Diffusion enregistrent dans un PNG. Ni l'une ni les autres ne sont signés, la page dit donc « probablement ».

### Mon image est-elle envoyée ?

Non. Elle est lue et vérifiée dans cet onglet. La page charge son propre vérificateur et sa liste de confiance, et n'envoie rien. C'est aussi pourquoi elle ne demande pas si un certificat a été révoqué depuis.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Personne n'apprend quelle image vous avez vérifiée.** Certaines fiches sont conservées en ligne, et un certificat peut être contrôlé auprès de l'entreprise qui l'a émis. L'un comme l'autre dirait à quelqu'un que vous avez cette image. Cette page ne fait ni l'un ni l'autre, et le dit quand cela laisse quelque chose de non vérifié.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit votre image, son nom ni ce que dit sa fiche. Chaque ligne qui en lit une est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne, après la première vérification.** Le vérificateur est chargé la première fois qu'une image a des Content Credentials, puis votre navigateur le garde. À partir de là, vous pouvez vous déconnecter et vérifier d'autres images. Après une mise à jour de cette page, il est chargé une nouvelle fois.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, `src/verify.js` pour la façon dont la bibliothèque est chargée et ce qu'elle a le droit de faire, et `src/story.js` pour la façon dont son rapport devient la réponse que vous lisez.
