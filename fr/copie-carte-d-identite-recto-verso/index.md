# Copie de carte d'identité

Les deux faces de la carte, sur une seule feuille, à sa taille réelle.

> Mettez les deux faces d'une carte d'identité ou d'un permis de conduire sur une page A4 ou Letter à la taille réelle de la carte, ou dans une seule image. La carte est trouvée, redressée et recadrée dans votre navigateur : rien n'est envoyé.

Cette page est un outil interactif de navigateur à l’adresse https://abox.tools/fr/copie-carte-d-identite-recto-verso/. Les fichiers sont traités sur l’appareil qui exécute ce navigateur. Tout partage volontaire ou fonction réseau facultative est expliqué sur la page. Voici son explication écrite ; ouvrez l’adresse pour l’utiliser.

## Vos cartes sont **traités dans votre navigateur**. Aucun envoi pour traitement.

Les deux photos sont décodées, redressées, mises en page et écrites dans la copie par votre propre navigateur, avec du calcul et les codecs qu'il embarque déjà. Cet outil n'a aucune fonction réseau d'aucune sorte — rien à récupérer, rien à envoyer, pas même un passage de relais vers un autre outil — parce que ce qu'on lui confie est une pièce d'identité, et que la copie d'une pièce d'identité est tout ce dont quelqu'un a besoin pour se faire passer pour vous.

- ✗ Aucun envoi
- ✗ Aucun compte
- ✗ Aucun filigrane de notre part
- ✓ Fonctionne hors ligne
- ✓ Code ouvert

## Comment copier le recto et le verso d'une carte d'identité sur une page

1. **Photographiez les deux faces.** Posez la carte sur quelque chose de plus sombre ou de plus clair qu'elle, tenez le téléphone au-dessus de façon que la carte entière soit dans le cadre, et remplissez le cadre autant que possible. Inclinez un peu le téléphone si la lumière se reflète sur la carte : un reflet cache ce qu'il y a dessous, et rien ne peut le récupérer après coup.
2. **Ajoutez les deux photos.** Déposez-les toutes les deux d'un coup et la première est prise pour le recto, ou utilisez le bouton de chaque face. « Inverser recto et verso » les met dans l'autre sens.
3. **Vérifiez les coins.** La carte est trouvée sur chaque photo et entourée d'un contour. Appuyez n'importe où sur une photo et le coin le plus proche vient sous votre doigt, ou atteignez-en un avec `Tab` et déplacez-le avec les flèches. Les boutons de rotation remettent une carte dans le bon sens.
4. **Mettez la copie en page.** Choisissez le papier — A4, Letter, ou pas de feuille du tout pour une seule image des deux faces — et si les deux se placent l'une au-dessus de l'autre ou côte à côte. Saisissez l'objet de la copie pour le faire écrire en travers de la carte, si vous le souhaitez.
5. **Enregistrez-la, et imprimez-la à 100 %.** Le PDF est le fichier à imprimer : réglez l'imprimante sur « taille réelle » ou 100 %, pas sur « ajuster à la page », et posez la carte sur le papier pour vérifier. Un JPEG ou un PNG sert à joindre la copie à un formulaire en ligne ou à un courriel.

## La version longue

[Comment copier le recto et le verso d'une carte d'identité sur une page](https://abox.tools/fr/guides/copier-une-carte-d-identite-recto-verso/): On vous demande une copie de votre carte d'identité, recto et verso, sur une seule page. Comment photographier les deux faces, les mettre sur une feuille A4 ou Letter à la taille réelle de la carte, l'imprimer sans qu'elle rétrécisse, et indiquer à quoi sert la copie.

## Aussi dans la boîte

- [Extraire l'audio d'une vidéo](https://abox.tools/fr/extraire-l-audio-d-une-video/): Déposez une vidéo et repartez avec le son. L'image n'est jamais décodée, et rien n'est envoyé.
- [Découpeur audio](https://abox.tools/fr/couper-un-audio/): Marquez au vol les passages à garder. Ils vous reviennent en un seul fichier, coupé là où vous l'avez dit.
- [Éditeur audio](https://abox.tools/fr/modifier-un-audio/): La passer à l'envers, changer la vitesse, relever un enregistrement trop faible : tout cela ici, sur votre machine.
- [Fusion et division de PDF](https://abox.tools/fr/fusionner-des-pdf/): Des pages déplacées sans aller-retour vers un serveur.

## Questions

### Les photos de ma carte d'identité sont-elles envoyées quelque part ?

Non. Les deux photos sont décodées, redressées, mises en page et écrites dans la copie par votre propre navigateur, sur votre propre matériel. Cet outil n'a aucune fonction réseau d'aucune sorte — il ne va jamais rien chercher et n'envoie jamais rien — et la `Content-Security-Policy` de la page ne le laisse même pas ouvrir une connexion pour relire son propre résultat. Chargez la page une fois, passez en mode avion : elle fonctionne toujours.

### La carte sortira-t-elle à la bonne taille à l'impression ?

Oui, si l'imprimante est réglée pour imprimer à 100 %. Le PDF place chaque face exactement à la taille de la carte — 85,6 sur 53,98 millimètres pour une carte au format carte bancaire — dans les mesures propres au fichier, et non en mettant à l'échelle l'image d'une page. Ce qui fait sortir les copies trop petites, c'est l'option « ajuster à la page » ou « réduire pour ajuster » de la boîte de dialogue d'impression, qui réduit toute la feuille de quelques pour cent ; choisissez plutôt « taille réelle », et posez la carte sur la copie imprimée pour vérifier que les deux correspondent.

### Pourquoi la carte sort-elle à la bonne forme et non écrasée ?

Parce que la forme n'est pas du tout mesurée sur la photo : c'est celle de la carte elle-même. Une carte photographiée de biais paraît plus courte du côté le plus éloigné, et un outil qui recadre le rectangle qu'il voit et l'étire dans une boîte produit une carte visiblement trapue ou allongée. Ici, les quatre coins sont projetés par une transformation de perspective sur un rectangle ayant exactement les proportions de la carte : chaque ligne droite sur la carte est donc droite sur la copie, et la carte garde sa propre forme quel que soit l'angle sous lequel elle a été photographiée.

### Que fait la « mention en filigrane », et faut-il l'utiliser ?

Elle écrit ce que vous saisissez — en général l'objet de la copie et la date, comme « Copie uniquement pour la location au 12 rue des Lilas, mars 2027 » — en lignes obliques répétées sur les deux faces, dans l'encre et l'intensité que vous choisissez. Elle est dessinée dans les pixels avant l'enregistrement du fichier : on ne peut donc pas l'ôter de la copie comme on retire une note posée sur un PDF. Une copie de pièce d'identité qui dit pourquoi elle a été remise est bien moins utile à quiconque voudrait la réutiliser pour autre chose, et c'est le conseil que donnent certains gouvernements pour les copies de pièces d'identité. Gardez-la assez légère pour que la carte reste lisible dessous.

### Les coins trouvés sont faux. Et maintenant ?

Faites-les glisser. Les coins sont une position de départ, pas une décision : chaque face est prise là où ses quatre coins finissent. Appuyez n'importe où sur la photo et le coin le plus proche saute sous votre doigt, et les flèches déplacent le coin sélectionné pixel par pixel. La carte est plus difficile à trouver sur une surface presque de sa couleur, et une carte blanche sur un bureau blanc en est la raison habituelle — posez-la sur quelque chose de plus sombre et reprenez la photo, ou placez les coins vous-même. Les cartes ont des coins arrondis : placez chaque coin là où ses deux bords droits se rejoindraient.

### Avec quelles cartes fonctionne-t-il ?

Avec toute carte dont les deux faces valent d'être copiées ensemble. Presque toutes les cartes d'identité, permis de conduire, titres de séjour, cartes d'assurance maladie, cartes d'étudiant et cartes bancaires ont la même taille — le format ISO ID-1 d'une carte bancaire — et c'est le réglage par défaut. Le format ID-2, plus grand, de certaines anciennes cartes d'identité est aussi proposé, et la page photo d'un passeport (ID-3) peut être placée seule sur une feuille. Certains permis sont imprimés en hauteur plutôt qu'en largeur ; tournez cette face avec les boutons de rotation et elle est mise en page en hauteur.

### Puis-je obtenir une seule image des deux faces plutôt qu'une page ?

Oui. Choisissez « Pas de feuille — juste les deux faces » comme papier et JPEG ou PNG comme fichier : la copie est alors une seule image des deux faces avec une étroite bordure blanche, ce que demande un formulaire en ligne qui veut les deux faces en un seul envoi. L'image enregistre sa propre résolution, si bien qu'un programme qui imprime d'après elle imprime la carte à sa taille réelle ; beaucoup se contentent d'ajuster une image au papier, et c'est pourquoi le PDF est le fichier à imprimer.

### Le téléchargement ne fait rien. Pourquoi ?

En général parce que la page est ouverte dans une autre application — une messagerie ou un réseau social — dont le navigateur intégré n'enregistre pas les téléchargements. Ouvrez plutôt la page dans le navigateur de votre téléphone, et les mêmes étapes enregistreront le fichier. Une fois chargée, elle n'a plus besoin du réseau : elle y fonctionne donc aussi hors ligne.

### Est-ce gratuit, et faut-il un compte ?

C'est gratuit, et il n'y a ni compte, ni connexion, ni période d'essai, ni limite au nombre de copies, ni filigrane de notre part — les seuls mots écrits sur une carte sont ceux que vous saisissez. Le site porte de la publicité, et c'est elle qui le paie ; on ne donne rien aux annonces sur votre carte.

## Comment cette promesse se vérifie

- **Le traitement se fait dans ce navigateur.** L’outil traite entrées et résultats dans le navigateur. Son code ne les envoie pas pour traitement. Content-Security-Policy limite ressources et destinations, mais les hôtes autorisés peuvent recevoir des requêtes : elle n’inspecte pas les données et ne prouve pas seule une absence d’envoi. Comparez code et requêtes de l’opération ou terminez l’opération locale déconnecté.
- **Il n'y a pas de modèle, donc rien à télécharger.** Trouver la carte est du calcul : le gradient de la photo, un vote pour les droites qu'elle contient, et une vérification de ce qui se trouve sous chaque côté du rectangle gagnant. C'est la recherche de coins du scanner de documents, partagée avec lui : aucun poids, aucun moteur d'inférence, rien qui se télécharge à la première utilisation — voir `src/shared/document-detect.js`.
- **La copie ne garde de vos photos que la carte.** Chaque face est redessinée à partir des pixels : le lieu, l'appareil et l'heure qu'un téléphone écrit dans une photo ne sont donc pas dans la copie. Le PDF enregistre le nom de cet outil et rien d'autre : ni date, ni auteur, ni nom de machine — voir `src/document.js`.
- **La mention en filigrane est dans l'image, pas par-dessus.** Ce que vous saisissez est dessiné dans les pixels de chaque face avant l'enregistrement : on ne peut donc pas l'ôter de la copie comme on le ferait d'un calque ou d'une annotation dans un PDF — voir `src/card.js`.
- **Rien ici ne va chercher quoi que ce soit, et il fonctionne hors ligne.** Il n'y a aucun `fetch`, aucun `XMLHttpRequest` et aucun `sendBeacon` nulle part dans `src/`, et cette page n'ouvre `connect-src` pour rien du tout. Débranchez-vous du réseau et l'outil ne change pas — la preuve qu'il vaut la peine de faire avant de photographier un passeport.

**Vérifiez vous-même.** Rien de ce qui précède n'est à croire sur parole. Cette page est produite à partir des gabarits et de la configuration du dépôt par un script de compilation que vous pouvez lire et exécuter vous-même, et le résultat est publié sur la branche `dist`, ce qui vous permet de comparer ce qui est servi avec ce que produit une compilation des sources : https://github.com/A-Box-of-Tools/website

Les fichiers à lire en premier sont `config/site.toml` pour la Content-Security-Policy, `src/shared/document-detect.js` pour la façon dont la carte est trouvée sans le moindre modèle, `src/layout.js` pour la place de chaque face sur le papier, `src/card.js` pour les coins et la mention écrite en travers de la carte, et `src/document.js` pour le PDF.
