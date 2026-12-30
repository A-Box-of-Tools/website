# Comment savoir si une image a été faite avec une IA

Parfois, le fichier vous le dit. Certains générateurs d'IA signent leurs images et écrivent dans la fiche qu'une IA les a faites, et cela se vérifie en quelques secondes. Quand le fichier ne dit rien, aucun outil ne peut vous le dire avec certitude. Mais vous pouvez encore en apprendre beaucoup sur la provenance d'une image.

[Ouvrir Vérificateur de Content Credentials](https://abox.tools/fr/verifier-les-content-credentials/): Lisez la fiche signée que portent certaines images : qui l'a signée, si une IA a servi, et si quelque chose a changé depuis. Votre image reste sur votre appareil.

Dernière mise à jour 28 décembre 2026

## La réponse courte

Procurez-vous le fichier d'origine, pas une capture d'écran. Ouvrez le [Vérificateur de Content Credentials](https://abox.tools/fr/verifier-les-content-credentials/) et déposez-le dedans. Si l'image a une fiche signée, vous voyez qui l'a signée, si elle dit qu'une IA a servi, et si l'image a été modifiée depuis. Si elle n'en a pas, vous n'avez encore rien appris, et l'étape suivante est de chercher où l'image est apparue en premier.

![La réponse pour un paysage dessiné : l'image est inchangée, mais signée par quelqu'un d'inconnu. À côté de « Faite avec une IA », il est écrit oui, la fiche dit qu'une IA a généré cette image. Le nom du signataire est signalé comme non confirmé.](https://abox.tools/screens/check-if-an-image-was-made-with-ai/answer.webp)

L'exemple de la page. Sa fiche dit qu'une IA l'a faite, et la page ajoute que le signataire n'est pas sur la liste officielle. L'image et les deux signataires sont inventés.

## 1. Lisez ce que dit le fichier

Les Content Credentials sont une fiche à l'intérieur du fichier, conforme à une norme ouverte appelée C2PA. Le programme qui a fait l'image écrit ce qu'il a fait et le signe. Trois choses décident de ce que vaut la fiche :

- **La signature correspond-elle encore ?** Si l'image a été modifiée ensuite par un programme qui ne signe pas, non.
- **Le signataire est-il sur la liste de confiance ?** Sinon, le nom n'est qu'une affirmation. N'importe qui peut fabriquer un certificat portant n'importe quel nom.
- **Que dit-elle de l'IA ?** « Générée » et « utilisée pour une partie » sont deux réponses différentes. Effacer un lampadaire d'une photo de vacances avec une IA n'en fait pas une image inventée.

Certains fichiers n'ont pas de fiche signée, mais une note non signée, ou les réglages du générateur qui les a faits. C'est un bon indice. Ce n'est pas une preuve, car n'importe qui peut l'écrire.

## 2. S'il n'y a rien, ne vous arrêtez pas là

Pas de Content Credentials ne veut pas dire pas d'IA. La plupart des images n'en ont pas, photographies comprises. Et ils se perdent facilement : une capture d'écran n'en a jamais, et beaucoup de messageries et de réseaux sociaux fabriquent une copie plus petite et les laissent de côté. Si l'on vous a envoyé une copie, demandez le fichier d'origine et vérifiez-le.

## 3. Cherchez la première copie

L'endroit d'où vient une image en dit généralement plus que ses pixels. Cherchez-la avec une recherche d'image inversée, qui, elle, envoie bien l'image à l'entreprise du moteur de recherche. Cherchez le résultat le plus ancien et la version la plus grande. Qui l'a publiée en premier, et cette source dit-elle d'où elle la tient ? Si elle est censée montrer un événement, en existe-t-il d'autres images, prises par d'autres personnes depuis d'autres endroits ?

## 4. Regardez de près, mais ne vous y fiez pas

Des inscriptions sur des panneaux qui ne sont pas tout à fait de l'écriture, une main qui se fond dans ce qu'elle tient, un reflet qui ne correspond pas, deux fois le même visage dans une foule : cela peut trahir une image générée. Une image sans rien de tout cela peut tout de même l'être, et les bons générateurs font moins de ces erreurs chaque année. Les vraies photographies ont aussi des mains bizarres, surtout après une forte compression.

## Pourquoi ne pas simplement utiliser un détecteur d'IA ?

Un détecteur regarde l'image et vous donne un pourcentage. C'est une supposition tirée des images sur lesquelles il a été entraîné. Les détecteurs laissent passer des images de générateurs plus récents, et ils déclarent fausses de vraies photographies, surtout quand elles ont été redimensionnées ou compressées. Si quelqu'un peut perdre un emploi, une note ou sa réputation à cause de la réponse, un pourcentage ne suffit pas. La plupart des détecteurs vous demandent aussi d'envoyer l'image.

## Si vous voulez qu'on croie vos propres images

Activez les Content Credentials dans votre appareil photo ou votre logiciel de retouche s'il les propose, et gardez le fichier d'origine. Envoyez ce fichier, et non une capture d'écran. Si vous retirez d'une photo ses [informations cachées](https://abox.tools/fr/guides/supprimer-les-donnees-exif-et-gps/) avant de la publier, les Content Credentials peuvent partir avec : gardez donc une copie qui les a encore.
