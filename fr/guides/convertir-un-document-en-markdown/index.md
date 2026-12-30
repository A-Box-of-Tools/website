# Comment convertir un document en Markdown

Le Markdown est du texte brut avec quelques signes dedans : `#` pour un titre, `-` pour une liste, des barres pour un tableau. Les logiciels de notes et les wikis le lisent, et les modèles d'IA aussi, qui voient alors où commence une section et à quelle colonne appartient quel nombre. Y arriver depuis un fichier Word est facile. Depuis un PDF, il faut relire ensuite.

[Ouvrir Fichier en Markdown](https://abox.tools/fr/fichier-en-markdown/): Transformez un PDF, un document Word ou une feuille de calcul en Markdown propre pour vos notes ou pour une IA. Titres, listes et tableaux compris.

Dernière mise à jour 28 décembre 2026

## La réponse courte

Ouvrez [Fichier en Markdown](https://abox.tools/fr/fichier-en-markdown/), déposez le fichier, et copiez le résultat ou enregistrez-le en fichier `.md`. Au-dessus du texte, vous pouvez lire ce qui a été omis.

![Le Markdown d'un court rapport : un titre, un paragraphe avec du texte en gras, un tableau de réparations avec des barres entre les cellules, et une liste numérotée. Une ligne au-dessus dit qu'une suppression du suivi des modifications a été omise.](https://abox.tools/screens/turn-a-document-into-markdown/result.webp)

L'exemple de la page, un rapport Word. Une phrase que quelqu'un avait supprimée avec le suivi des modifications n'est pas dans le résultat, et la page le dit.

## Partez du fichier Word ou Excel si vous le pouvez

Un fichier Word dit « ceci est un titre » et « ceci est un tableau ». Un PDF dit seulement quelle lettre va à quel endroit du papier, et il faut en déduire les titres et les tableaux. Si vous avez les deux, ou si vous pouvez demander l'original, prenez l'original. Le résultat demande moins de vérifications.

## Si le PDF est un scan

Un scan est la photographie d'une page, sans texte dedans. Un test rapide : ouvrez le PDF et essayez de sélectionner un mot. Si vous n'y arrivez pas, un convertisseur n'y arrivera pas non plus. Beaucoup de scanners et de logiciels PDF ont un réglage appelé reconnaissance de texte ou OCR. Passez par là d'abord, puis convertissez le nouveau fichier. Si seules certaines pages sont des scans, on vous dit lesquelles.

## Quoi vérifier ensuite

- **Les tableaux venus d'un PDF.** Comparez la première et la dernière ligne avec l'original. Quand une colonne a glissé, c'est là que cela se voit d'ordinaire. S'il ne vous faut que les nombres, [PDF en CSV](https://abox.tools/fr/pdf-en-csv/) est fait pour cela et contrôle les sommes et les soldes.
- **Les pages avec des colonnes ou des encadrés.** Les pages de magazine, les formulaires et les diapositives peuvent sortir dans le mauvais ordre.
- **Les nombres d'une feuille de calcul.** Vous obtenez la valeur, sans son symbole monétaire ni ses séparateurs de milliers. Le résultat d'une formule est le dernier qui a été enregistré.
- **Les images.** Les graphiques et les photos ont disparu. Si l'un d'eux porte le propos du document, décrivez-le en une phrase.

## Ce qui est omis exprès

Les fichiers Word peuvent contenir des phrases supprimées avec le suivi des modifications, du texte défini comme masqué, et des commentaires. Les fichiers Excel peuvent contenir des lignes et des feuilles masquées. Vous ne les voyez pas en lisant le document : il est donc facile de les transmettre sans le savoir. Ils sont omis, et comptés, pour que vous sachiez où chercher si vous les vouliez.

## Avant de le coller dans une IA

La conversion se fait sur votre appareil. Ce que vous collez n'y reste pas. Si le document nomme des personnes, des comptes ou des prix qui ne doivent pas sortir, retirez-les d'abord. C'est plus facile dans le Markdown que dans le fichier, parce que c'est du texte brut et que vous pouvez y faire une recherche. Et si le document est long, ne donnez à l'IA que les sections sur lesquelles porte votre question. Les titres les rendent faciles à découper.
