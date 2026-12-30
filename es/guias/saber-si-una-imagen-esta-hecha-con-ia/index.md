# Cómo saber si una imagen está hecha con IA

A veces te lo dice el archivo. Algunos generadores de IA firman sus imágenes y escriben en el registro que las hizo una IA, y eso se comprueba en unos segundos. Cuando el archivo no dice nada, ninguna herramienta puede decírtelo con certeza. Pero aún puedes averiguar bastante sobre la procedencia de una imagen.

[Abrir Verificador de credenciales de contenido](https://abox.tools/es/comprobar-credenciales-de-contenido/): Lee el registro firmado que llevan algunas imágenes: quién lo firmó, si se usó IA y si algo ha cambiado desde entonces. Tu imagen no sale de tu dispositivo.

Última actualización 28 de diciembre de 2026

## La respuesta corta

Consigue el archivo original, no una captura de pantalla. Abre el [Verificador de credenciales de contenido](https://abox.tools/es/comprobar-credenciales-de-contenido/) y suéltalo dentro. Si la imagen tiene un registro firmado, verás quién la firmó, si dice que se usó IA y si la imagen ha cambiado desde entonces. Si no tiene ninguno, todavía no has averiguado nada, y el paso siguiente es buscar dónde apareció la imagen por primera vez.

![La respuesta para un paisaje dibujado: la imagen no ha cambiado, pero la firma alguien desconocido. Junto a la pregunta de si se hizo con IA dice que sí, que según el registro la generó una IA. El nombre del firmante aparece como no confirmado.](https://abox.tools/screens/check-if-an-image-was-made-with-ai/answer.webp)

El ejemplo de la página. Su registro dice que la hizo una IA, y la página añade que el firmante no está en la lista oficial. La imagen y los dos firmantes son inventados.

## 1. Lee lo que dice el archivo

Las credenciales de contenido (Content Credentials) son un registro dentro del archivo, hecho según un estándar abierto llamado C2PA. El programa que hizo la imagen escribe lo que ha hecho y lo firma. Tres cosas deciden cuánto vale el registro:

- **¿Sigue encajando la firma?** Si después cambió la imagen un programa que no firma, ya no encaja.
- **¿Está el firmante en la lista de confianza?** Si no, el nombre es solo una afirmación. Cualquiera puede hacer un certificado que diga el nombre que sea.
- **¿Qué dice sobre la IA?** «Generada» y «usada para una parte» son respuestas distintas. Quitar con IA una farola de una foto de vacaciones no la convierte en una imagen inventada.

Algunos archivos no tienen un registro firmado, pero sí una nota sin firmar o los ajustes del generador que los hizo. Es un buen indicio. No es una prueba, porque eso lo puede escribir cualquiera.

## 2. Si no hay nada, no te quedes ahí

Que no haya credenciales no significa que no haya IA. La mayoría de las imágenes no tienen, incluidas las fotografías. Y se pierden con facilidad: una captura de pantalla nunca las tiene, y muchas aplicaciones de mensajería y redes sociales hacen una copia más pequeña y las dejan fuera. Si te han enviado una copia, pide el archivo original y comprueba ese.

## 3. Busca la primera copia

De dónde viene una imagen suele decirte más que sus píxeles. Búscala con una búsqueda inversa de imágenes, que sí envía la imagen a la empresa del buscador. Mira cuál es el resultado más antiguo y cuál la versión más grande. ¿Quién la publicó primero, y dice de dónde la sacó? Si se supone que muestra un acontecimiento, ¿hay otras imágenes de él, hechas por otras personas desde otros sitios?

## 4. Mira de cerca, pero no te fíes de eso

Unos carteles con letras que no llegan a ser letras, una mano que se funde con lo que sujeta, un reflejo que no cuadra, la misma cara dos veces en una multitud: todo eso puede delatar una imagen generada. Una imagen sin nada de eso puede ser generada igualmente, y los buenos generadores cometen menos errores de estos cada año. Las fotografías reales también tienen manos raras, sobre todo después de una compresión fuerte.

## ¿Por qué no usar un detector de IA y ya está?

Un detector mira la imagen y te da un porcentaje. Es una suposición basada en las imágenes con las que se entrenó. A los detectores se les escapan las imágenes de generadores más nuevos, y llaman falsas a fotografías reales, más aún cuando se han redimensionado o comprimido. Si por la respuesta alguien puede perder un trabajo, una nota o su buen nombre, un porcentaje no basta. Además, la mayoría de los detectores necesitan que subas la imagen.

## Si quieres que crean en tus propias imágenes

Activa las credenciales de contenido en tu cámara o en tu programa de edición, si las tiene, y conserva el archivo original. Envía ese archivo, y no una captura de pantalla. Si limpias los [datos ocultos](https://abox.tools/es/guias/eliminar-datos-exif-y-gps/) de una foto antes de publicarla, las credenciales pueden irse con ellos, así que guarda una copia que aún las tenga.
