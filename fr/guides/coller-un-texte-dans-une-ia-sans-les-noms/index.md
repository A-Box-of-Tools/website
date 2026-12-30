# Comment coller un texte dans une IA sans lui donner les noms

Vous voulez de l'aide pour un e-mail, et il y a un client dans cet e-mail. Le modèle n'a pas besoin de savoir qui. Voici comment demander sans le dire, comment obtenir une réponse avec les bons noms, et ce que retirer les noms ne fait pas.

[Ouvrir Caviarder un texte pour l'IA](https://abox.tools/fr/caviarder-un-texte-pour-l-ia/): Remplacez noms, téléphones, adresses e-mail et numéros de compte par des étiquettes avant de coller, puis retransformez les étiquettes en vrais mots dans la réponse.

Dernière mise à jour 28 décembre 2026

## La réponse courte

Collez le texte dans [Caviarder un texte pour l'IA](https://abox.tools/fr/caviarder-un-texte-pour-l-ia/), lisez la version propre, et copiez-la dans le chat. Quand la réponse arrive, collez-la dans la dernière zone de la même page. Les étiquettes redeviennent les vrais mots. Gardez l'onglet ouvert entre-temps.

## Pourquoi une étiquette et pas un blanc

Supprimer les noms est la première idée qui vient, et elle gâche la réponse. « ___ a dit à ___ que ___ avait payé » n'est pas une phrase sur laquelle on puisse vous aider. Une étiquette garde la forme : `[NAME_1]` a dit à `[NAME_2]` que `[NAME_1]` avait payé. Le modèle peut suivre, et vous pouvez revenir en arrière.

![Une lettre au sujet d'un dépôt de garantie, avec des étiquettes comme NAME_1, ADDRESS_1 et PHONE_1 là où se trouvaient les noms, la rue et le numéro.](https://abox.tools/screens/paste-into-ai-without-names/clean.webp)

Ce que reçoit le modèle. Le propriétaire porte la même étiquette les deux fois où il est mentionné.

Cela ne marche que si la même personne reçoit toujours la même étiquette, dans le premier message comme dans le cinquième. À la main, c'est fastidieux, et c'est l'essentiel de ce à quoi sert l'outil.

## Ce qu'il trouve, et ce qu'il manque

Tout ce qui a une forme fixe est trouvé de façon fiable : les adresses e-mail, les numéros de carte, les comptes bancaires, les numéros de téléphone avec indicatif de pays, les numéros d'identité dont le chiffre de contrôle est juste, et les clés d'API.

Les noms, c'est autre chose. Rien dans l'orthographe de « Mark » ou de « Lin » ne dit qu'il y a là une personne. L'outil trouve un nom après un titre de civilité, une formule d'appel, une signature ou un intitulé, et le propose comme une supposition. Un nom au milieu d'une phrase est généralement manqué, et les noms chinois le sont plus souvent, parce que le chinois ne met pas d'espaces entre les mots. Dans toute autre langue, y compris en français, ni les noms ni les adresses ne sont trouvés : ajoutez-les vous-même. Une fois que vous avez ajouté un nom, il est remplacé partout où il apparaît.

Lisez donc le texte propre une fois avant de le copier. Cela prend une minute, et c'est cette étape qui fait le travail.

## Rétablir la réponse

![Une réponse collée dans la page avec ses étiquettes et, en dessous, la même réponse où les noms, l'adresse et le numéro de compte ont été remis et marqués.](https://abox.tools/screens/paste-into-ai-without-names/restored.webp)

Les mots que la page a remis sont marqués, pour que vous puissiez les vérifier.

Les modèles modifient parfois une étiquette : ils perdent les crochets, ou mettent une barre oblique inverse devant le tiret bas. Ces formes sont reconnues. Si le modèle en invente une, un `[NAME_4]` dans une lettre où il n'y a que deux personnes, la page le dit et vous la laisse.

Si vous n'aurez pas la réponse aujourd'hui, enregistrez les étiquettes dans un fichier avant de fermer l'onglet. Ce fichier est la liste de tout ce que vous avez retiré : sa place est donc là où est celle de l'original, et pas dans le même dossier que la version que vous partagez.

## Ce que retirer les noms ne fait pas

- **Cela ne rend pas le texte anonyme.** Une fonction, une ville et une date peuvent désigner une seule personne. Si c'est l'histoire elle-même qui est le secret, une étiquette ne le gardera pas.
- **Cela ne change pas ce que le service conserve.** Le texte que vous collez est stocké selon les conditions, quelles qu'elles soient, que vous avez avec lui. Pour en savoir plus : [Est-il sûr d'envoyer ses fichiers à une IA ?](https://abox.tools/fr/guides/est-il-sur-d-envoyer-ses-fichiers-a-une-ia/)
- **Cela ne remplace pas un règlement.** Si votre travail interdit de mettre des documents de clients dans un chat, retirer les noms suffit peut-être, ou peut-être pas. Demandez à qui a écrit la règle.
- **Cela ne lit ni les images ni les pièces jointes.** Pour une capture d'écran, il faut le [Caviardage d'image](https://abox.tools/fr/caviarder-une-image/), et pour un PDF, le [Caviardeur de PDF](https://abox.tools/fr/caviarder-un-pdf/).
