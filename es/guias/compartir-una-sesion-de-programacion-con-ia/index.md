# Cómo compartir una sesión de programación con IA sin compartir tus secretos

Alguien te ha pedido la transcripción de una sesión con un agente de programación. El archivo está en tu disco, es fácil de enviar y contiene bastante más que la conversación. Esto es lo que hay dentro, cómo obtener una copia limpia y qué es lo que una copia limpia no arregla.

[Abrir Visor y censor de sesiones de IA](https://abox.tools/es/visor-de-sesiones-de-ia/): Abre un archivo de sesión, léelo como una conversación y guarda una copia sin las claves, las contraseñas y los nombres que contiene.

Última actualización 28 de diciembre de 2026

## La respuesta corta

Abre el archivo en el [Visor y censor de sesiones de IA](https://abox.tools/es/visor-de-sesiones-de-ia/), repasa la lista de lo que ha encontrado, lee la conversación en busca de lo que no podía saber y guarda la copia. Envía la copia. Si había una clave real, cambia también esa clave.

## Encontrar el archivo

Claude Code escribe un archivo por sesión en `~/.claude/projects/`, dentro de una carpeta que se llama como la carpeta en la que trabajabas, con las barras convertidas en guiones. Codex los escribe en `~/.codex/sessions/`, ordenados por años, meses y días. Los dos son `.jsonl`: un registro en cada línea, que se añade según avanza la sesión. El archivo más reciente suele ser el que buscas.

Las carpetas empiezan por un punto, así que el cuadro para elegir archivos puede no mostrarlas. Escribe la ruta en la casilla del nombre o, en un Mac, pulsa `Cmd`+`Shift`+`.` para mostrar las carpetas ocultas.

## Qué hay dentro además de la conversación

- **Cada archivo que leyó el agente**, entero, tal como estaba cuando lo leyó. Si miró `.env` para ver cómo estaba configurado algo, el contenido de `.env` está en la sesión.
- **La salida de cada comando**, incluidos los que no estabas mirando. Volcados del entorno, filas de una base de datos y trazas de error con una dirección dentro acaban todos aquí.
- **Tus carpetas.** Una ruta como `/Users/your.name/clients/their-name/` dice quién eres y para quién trabajas, en casi todas las líneas.
- **Segundas copias.** La salida de una herramienta se registra muchas veces por duplicado, una como el mensaje y otra en un campo a su lado. Al limpiar a mano en un editor de texto se suele encontrar la primera.
- **Imágenes.** Una captura de pantalla que pegaste está guardada en el archivo, y enseña lo que hubiera en la pantalla.

## Repasar la lista

![La lista de lo encontrado en la sesión de ejemplo, agrupada en claves de API, contraseñas, direcciones de correo, números de teléfono, nombres y nombres de cuenta, cada uno con una casilla y las palabras que lo rodean.](https://abox.tools/screens/share-an-ai-coding-session/found.webp)

Lo que revela la sesión de ejemplo. Una suposición se señala como tal, y no viene marcada.

Lo que se puede reconocer con certeza, o casi, empieza marcado: una clave que comienza como comienzan las de quien la emite, un valor junto a la palabra `password`, un número de tarjeta cuyo dígito de control es correcto. Lo que solo es probable se señala como suposición y se deja en tus manos. Los nombres son siempre suposiciones, porque nada en cómo se escribe una palabra dice que sea el nombre de alguien.

Marcar un valor lo quita de todas partes, no solo de donde se detectó. Una contraseña de base de datos encontrada en un archivo de configuración desaparece también del mensaje de error de cuarenta líneas más abajo.

## Lo que solo tú puedes encontrar

Ningún patrón sabe que el nombre de un proyecto es confidencial, que «la oficina de Leeds» identifica a un cliente o que la contraseña se dio en una frase sin la palabra «contraseña». Lee la conversación entera una vez. Cuando veas algo, selecciónalo y pulsa «Quitar lo seleccionado».

Activa después «Mostrarla con las sustituciones hechas» y vuelve a recorrerla como si fueras la persona que la recibe. Lo que hay en la pantalla es lo que habrá en el archivo.

![La conversación de ejemplo con etiquetas como SECRET_1, EMAIL_1 y USER_1 en el lugar de la clave, la dirección y el nombre de cuenta.](https://abox.tools/screens/share-an-ai-coding-session/replaced.webp)

El mismo valor lleva la misma etiqueta todas las veces, así que la conversación se puede seguir.

## En qué formato guardarla

Elige **JSONL** cuando la vaya a leer un programa: un informe de error para quienes hacen el agente, o un script tuyo. Se conservan todos los registros y solo han cambiado los valores que marcaste. Elige **Markdown** para una incidencia o un documento, y **una página web** para alguien que solo quiere leerla. Esos dos contienen únicamente lo que la página esté mostrando, así que una sesión larga se acorta muchísimo con las llamadas a herramientas desactivadas.

## Si había una clave real

Cámbiala, en el servicio que la emitió, compartas o no la sesión. Ya se ha enviado a la empresa que ejecuta el modelo como parte de la conversación, y sigue en el archivo original y en cualquier copia de seguridad de tu carpeta personal. Quitarla de una copia evita que llegue más lejos. Solo una clave nueva hace que la antigua no valga nada.

## Por qué no pegarla en un visor online

Porque el archivo que te preocupa es el que estarías subiendo. La herramienta de aquí es una página de JavaScript que lee el archivo en tu propio equipo, y funciona con la red desconectada. En [¿Es seguro pegar texto en una herramienta online?](https://abox.tools/es/guias/es-seguro-pegar-texto-en-una-herramienta-online/) se explica cómo comprobar una afirmación así en lugar de creértela.
