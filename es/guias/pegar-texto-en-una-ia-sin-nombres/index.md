# Cómo pegar un texto en una IA sin darle los nombres

Quieres ayuda con un correo, y en el correo hay un cliente. El modelo no necesita saber quién es. Esto es cómo preguntar sin decirlo, cómo obtener una respuesta con los nombres correctos y qué es lo que no se consigue quitando los nombres.

[Abrir Censor de texto para IA](https://abox.tools/es/censurar-texto-para-ia/): Cambia nombres, teléfonos, correos y números de cuenta por etiquetas antes de pegar, y vuelve a convertir las etiquetas en las palabras reales en la respuesta.

Última actualización 28 de diciembre de 2026

## La respuesta corta

Pega el texto en [Censor de texto para IA](https://abox.tools/es/censurar-texto-para-ia/), lee la versión limpia y copia esa en el chat. Cuando llegue la respuesta, pégala en el último cuadro de la misma página. Las etiquetas vuelven a ser las palabras reales. No cierres la pestaña entre una cosa y la otra.

## Por qué una etiqueta y no un hueco

Borrar los nombres es lo primero que se ocurre, y estropea la respuesta. «___ le dijo a ___ que ___ había pagado» no es una frase con la que nadie pueda ayudar. Una etiqueta conserva la forma: `[NAME_1]` le dijo a `[NAME_2]` que `[NAME_1]` había pagado. El modelo puede seguirla, y tú puedes deshacer el cambio.

![Una carta sobre una fianza con etiquetas como NAME_1, ADDRESS_1 y PHONE_1 en el lugar de los nombres, la calle y el número.](https://abox.tools/screens/paste-into-ai-without-names/clean.webp)

Lo que recibe el modelo. El casero lleva la misma etiqueta las dos veces que se le menciona.

Esto solo funciona si la misma persona recibe siempre la misma etiqueta, en el primer mensaje y en el quinto. A mano es pesado, y es la mayor parte de lo que hace la herramienta.

## Qué encuentra y qué se le escapa

Todo lo que tiene una forma fija se encuentra con fiabilidad: direcciones de correo, números de tarjeta, cuentas bancarias, teléfonos con prefijo de país, números de documento de identidad cuyo dígito de control cuadra y claves de API.

Los nombres son otra cosa. Nada en cómo se escribe «Mark» o «Lin» dice que ahí haya una persona. En un texto en inglés, la herramienta encuentra un nombre después de un tratamiento, un saludo, una despedida o un rótulo, y lo ofrece como una suposición. Un nombre en mitad de una frase normalmente se le escapa, y los nombres chinos se le escapan más a menudo, porque el chino no pone espacios entre las palabras. En cualquier otro idioma, también en español, no encuentra ni nombres ni direcciones, así que añádelos tú. Una vez que has añadido un nombre, se sustituye en todos los sitios donde aparece.

Así que lee una vez el texto limpio antes de copiarlo. Lleva un minuto, y es el paso que de verdad hace el trabajo.

## Recuperar la respuesta

![Una respuesta pegada en la página con sus etiquetas y, debajo, la misma respuesta con los nombres, la dirección y el número de cuenta restaurados y resaltados.](https://abox.tools/screens/paste-into-ai-without-names/restored.webp)

Las palabras que la página ha restaurado están resaltadas, para que puedas comprobarlas.

A veces los modelos alteran una etiqueta: le quitan los corchetes o ponen una barra invertida delante del guion bajo. Esas se reconocen. Si el modelo se inventa una, un `[NAME_4]` en una carta en la que hay dos personas, la página lo dice y te la deja a ti.

Si no vas a tener la respuesta hoy, guarda las etiquetas en un archivo antes de cerrar la pestaña. Ese archivo es la lista de todo lo que quitaste, así que debe estar donde esté el original, y no en la misma carpeta que la versión que compartes.

## Lo que no se consigue quitando los nombres

- **No hace anónimo el texto.** Un cargo, una ciudad y una fecha pueden señalar a una sola persona. Si el secreto es la propia historia, una etiqueta no lo guarda.
- **No cambia lo que conserva el servicio.** El texto que pegas se almacena según las condiciones que tengas con ese servicio. Hay más sobre eso en [¿Es seguro subir archivos a una IA?](https://abox.tools/es/guias/es-seguro-subir-archivos-a-una-ia/)
- **No sustituye a una política.** Si en tu trabajo no se puede meter material de clientes en un chat, quitar los nombres puede bastar o no bastar. Pregunta a quien la escribió.
- **No lee imágenes ni archivos adjuntos.** Para una captura de pantalla hace falta el [Censor de imágenes](https://abox.tools/es/censurar-imagen/), y para un PDF, el [Censor de PDF](https://abox.tools/es/censurar-pdf/).
