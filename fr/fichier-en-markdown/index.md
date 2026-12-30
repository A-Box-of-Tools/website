# Fichier en Markdown

Transformez un PDF, un document Word ou une feuille de calcul en Markdown propre pour vos notes ou pour une IA. Titres, listes et tableaux compris.

> Convertissez un PDF, un .docx ou un .xlsx en Markdown dans votre navigateur. Garde titres, listes, tableaux, liens et notes de bas de page, et vous dit ce qui a été omis. Pour notes, wikis et prompts d'IA. Les pages numérisées n'ont pas de texte à convertir. Rien n'est envoyé.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/fichier-en-markdown/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos fichiers sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Le fichier est ouvert et converti par du JavaScript dans cet onglet. La plupart des gens qui veulent du Markdown s'apprêtent à choisir ce qu'une IA pourra voir, et ce choix ne vaut pas grand-chose si le fichier entier a déjà été envoyé à un convertisseur.

- ✗ Aucun envoi
- ✗ Aucune limite de pages
- ✗ Aucun compte
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment convertir un fichier en Markdown

1. **Déposez le fichier.** Un PDF, un `.docx` ou un `.xlsx`. Plusieurs à la fois sont convertis l'un après l'autre.
2. **Lisez ce qui a été omis.** Les images, les commentaires, les suppressions du suivi des modifications, les feuilles masquées et les pages sans texte sont comptés au-dessus du résultat.
3. **Relisez le résultat.** Surtout avec un PDF, où les titres et les tableaux sont déduits de la disposition de la page.
4. **Copiez-le ou enregistrez-le.** En fichier `.md`, ou tous ensemble dans un ZIP.

## La version longue

[Comment convertir un document en Markdown](https://abox.tools/fr/guides/convertir-un-document-en-markdown/): Obtenir un Markdown propre à partir d'un PDF, d'un .docx ou d'un .xlsx pour des notes, un wiki ou un prompt d'IA. De quel fichier partir, ce qui se perd, comment vérifier tableaux et titres, et que faire d'un scan.

## Aussi dans la boîte

- [Extracteur de reçus et factures](https://abox.tools/fr/extraire-recus-factures/): Lisez les photos, vérifiez les champs et cadrages, puis préparez des pièces jointes compressées et les totaux pour votre messagerie.
- [Images en PDF](https://abox.tools/fr/images-en-pdf/): Réunir vos images dans un seul document.
- [Scanner de documents](https://abox.tools/fr/scanner-un-document/): Photographiez la page. Vous récupérez quelque chose qui a l'air scanné.
- [Copie de carte d'identité](https://abox.tools/fr/copie-carte-d-identite-recto-verso/): Les deux faces de la carte, sur une seule feuille, à sa taille réelle.

## Questions

### Peut-il convertir un PDF numérisé ?

Non. Un scan est l'image d'une page, et cette page lit du texte. Elle vous dit quand un PDF, ou certaines de ses pages, n'en contient pas. Si votre scanner ou votre logiciel PDF sait reconnaître le texte, faites-le d'abord et convertissez le nouveau fichier.

### Quels fichiers accepte-t-il ?

PDF, Word (`.docx`) et Excel (`.xlsx`), y compris avec des macros, qui sont ignorées. Les anciens fichiers `.doc` et `.xls` doivent d'abord être enregistrés dans le nouveau format, et un mot de passe doit être retiré avant.

### Pourquoi un titre ou un tableau est-il faux ?

Un PDF ne dit pas ce qui est un titre, une liste ou un tableau. Il n'a que des lettres à des emplacements sur une page, et tout cela est donc déduit : des lettres plus grandes sont un titre, et des morceaux alignés sont un tableau. La plupart des rapports sortent bien. Les pages de magazine et les formulaires, souvent non. Si vous avez le fichier Word, convertissez-le plutôt.

### Que deviennent les images et les graphiques ?

Ils sont omis et comptés. Si une image d'un document Word a une description, celle-ci est mise à sa place.

### Que fait-il du suivi des modifications et des commentaires ?

Vous obtenez le document comme si toutes les modifications étaient acceptées. Le texte supprimé, le texte masqué et les commentaires sont omis, pour que vous ne les transmettiez pas à quelqu'un par accident, et l'on vous dit combien il y en avait.

### Les formules d'une feuille de calcul sont-elles gardées ?

Vous obtenez le résultat qu'Excel a enregistré avec chaque formule, et non la formule. Les dates sont écrites année-mois-jour, et les pourcentages gardent leur signe. Les feuilles et les lignes masquées sont omises et comptées.

### Mon fichier est-il envoyé ?

Non. Il est converti par du JavaScript dans cet onglet, et la page n'a aucune fonction réseau d'aucune sorte. Elle fonctionne réseau débranché. Si vous collez le résultat dans un chat IA, c'est là qu'il quitte votre appareil.

### Est-ce gratuit, et y a-t-il une limite ?

C'est gratuit, sans compte et sans limite de pages. Un classeur donne au plus 300 000 cellules. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur votre fichier.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Rien dans le fichier n'est exécuté ni affiché comme une page.** Les macros ne sont même pas ouvertes. Le résultat est du texte brut dans une zone de texte, et tout HTML écrit dans le document est échappé : il reste donc du texte où que vous le colliez.
- **Ce que Google charge, et ce qu'on ne lui donne pas.** Les scripts de publicité et de mesure viennent de Google. Aucun d'eux ne reçoit un mot du fichier, son nom ni sa longueur. Chaque ligne qui en lit un est servie depuis cette origine et figure dans le dépôt.
- **Il fonctionne hors ligne.** Débranchez le réseau et l'outil est inchangé, parce qu'il n'y a jamais eu d'étape réseau dedans. C'est la preuve la plus simple qui soit.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, et `src/from-pdf.js`, `src/from-word.js` et `src/from-excel.js` pour la façon dont chaque type de fichier est lu.
