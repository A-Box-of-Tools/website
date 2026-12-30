# Comparer des PDF et des images

Donnez-lui la version que vous avez envoyée et celle qu'on vous a rendue. Il liste chaque mot modifié dans un PDF, ou marque chaque partie modifiée d'une image.

> Comparez deux versions d'un PDF ou d'une image dans votre navigateur. Voyez chaque mot modifié, ajouté, supprimé ou déplacé avec sa page, ou chaque partie d'une image qui diffère, encadrée et numérotée. Rien n'est envoyé.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/comparer-des-pdf-et-des-images/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos fichiers sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Les deux fichiers sont ouverts et comparés par du JavaScript dans cet onglet. Ce que l'on compare, ce sont des contrats, des offres et des maquettes pas encore publiées, et toujours par deux : aucune des deux versions n'est donc envoyée où que ce soit.

- ✗ Aucun envoi
- ✗ Aucune limite de pages
- ✗ Aucun compte
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment comparer deux versions d'un PDF ou d'une image

1. **Déposez les deux versions.** L'ancienne à gauche et la nouvelle à droite, ou les deux ensemble. Inversez-les si elles sont arrivées dans le mauvais sens.
2. **Lisez la liste.** Pour un PDF, chaque entrée est un mot ou un passage modifié, ajouté, supprimé ou déplacé. Pour une image, chacune est un endroit numéroté.
3. **Appuyez sur une entrée pour la voir.** Les deux versions s'ouvrent à cet endroit, avec la différence marquée sur chacune.
4. **Enregistrez ce dont vous avez besoin.** La liste en fichier texte, ou la nouvelle image avec ses cadres.

## La version longue

[Comment comparer deux versions d'un PDF](https://abox.tools/fr/guides/comparer-deux-versions-d-un-pdf/): Trouvez chaque mot qui a changé dans un contrat, un devis ou un rapport qu'on vous a renvoyé. Ce qu'une comparaison de mots ne voit pas, que faire des scans et des signatures, et comment comparer aussi l'aspect d'une page.

## Aussi dans la boîte

- [PDF en CSV](https://abox.tools/fr/pdf-en-csv/): Transformez les tableaux détectés de PDF contenant du texte en lignes pour un tableur.
- [Fichier en Markdown](https://abox.tools/fr/fichier-en-markdown/): Transformez un PDF, un document Word ou une feuille de calcul en Markdown propre pour vos notes ou pour une IA. Titres, listes et tableaux compris.
- [Extracteur de reçus et factures](https://abox.tools/fr/extraire-recus-factures/): Lisez les photos, vérifiez les champs et cadrages, puis préparez des pièces jointes compressées et les totaux pour votre messagerie.
- [Images en PDF](https://abox.tools/fr/images-en-pdf/): Réunir vos images dans un seul document.

## Questions

### Qu'est-ce qui est comparé exactement dans un PDF ?

Les mots, dans l'ordre, et si les images des pages ont été remplacées. Cela trouve un chiffre modifié, une clause supprimée et un paragraphe déplacé. Cela ne voit pas un changement de police ou de couleur, un trait tiré sur quelque chose, une signature, ni quoi que ce soit à l'intérieur d'une image. Si cela compte, enregistrez les pages en images et comparez-les ici.

### Pourquoi la page est-elle dessinée si simplement ?

Dessiner un PDF exactement comme il se présente demande un gros programme à part entière, et ce site n'en embarque pas. Le dessin place chaque mot là où il se trouve pour que vous puissiez le repérer. Ouvrez le fichier lui-même pour voir son aspect.

### Un paragraphe est passé à la page suivante. Tout ce qui suit est-il marqué ?

Non. Les mots sont comparés comme un seul long texte : un saut de ligne ou de page à un nouvel endroit n'est donc pas une différence.

### Peut-il comparer des documents numérisés ?

Un scan est l'image d'une page, sans aucun mot dedans, et la page vous le dit quand c'est ce que vous lui avez donné. Enregistrez chaque page en image et comparez ces images. Deux scans d'une même feuille ne sont jamais parfaitement alignés : attendez-vous à beaucoup de petites différences.

### Pourquoi des parties de mon image qui me semblent identiques sont-elles marquées ?

Réenregistrer un JPEG modifie un peu presque chaque pixel. Le curseur règle la part de ces écarts qui est ignorée. Déplacez-le vers la droite jusqu'à ce qu'il ne reste que de vraies différences, ou tout à gauche pour tout voir.

### Et si les deux images n'ont pas la même taille ?

Si elles ont les mêmes proportions, la seconde est redimensionnée pour correspondre. Si des lignes ont été ajoutées, comme quand une bannière apparaît sur une page web, le reste est d'abord remis en face. Sinon, elles sont comparées à partir du coin supérieur gauche, et la page le dit.

### Mes fichiers sont-ils envoyés ?

Non. Ils sont lus par du JavaScript dans cet onglet, et la page n'a aucune fonction réseau d'aucune sorte. Elle fonctionne réseau débranché.

### Est-ce gratuit, et y a-t-il une limite ?

C'est gratuit, sans compte et sans limite de pages. Une image peut avoir jusqu'à 50 millions de pixels. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur vos fichiers.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Aucun des deux fichiers n'est modifié.** Ils sont seulement lus. La liste et l'image marquée sont de nouveaux fichiers, créés quand vous les demandez.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit un mot, un pixel, un nom de fichier ni le nombre de différences. Chaque ligne qui lit un fichier est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne.** Débranchez le réseau et l'outil est inchangé, parce qu'il n'y a jamais eu d'étape réseau dedans. C'est la preuve la plus simple qui soit.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, et `src/compare-words.js` et `src/compare-pixels.js` pour les deux comparaisons.
