# Visor y censor de sesiones de IA

Abre un archivo de sesión, léelo como una conversación y guarda una copia sin las claves, las contraseñas y los nombres que contiene.

> Abre un JSONL de sesión de Claude Code o Codex y léelo como una conversación. Encuentra claves de API, contraseñas, correos y nombres, te deja revisar cada uno y guarda una copia censurada en JSONL, Markdown o HTML. No se sube nada.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/visor-de-sesiones-de-ia/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus sesiones se **procesan en tu navegador**. No se suben para procesarlos.

Una sesión contiene más que la conversación: los archivos que leyó un agente, la salida de cada comando, los nombres de tus carpetas y todo lo que se pegó en ella. Esta página la lee con JavaScript en esta pestaña. No tiene ninguna función de red de ningún tipo, así que la sesión no tiene adónde ir.

- ✗ Sin subidas
- ✗ Sin cuenta
- ✗ No se ejecuta nada de lo que contiene
- ✓ Funciona sin conexión
- ✓ Código abierto

## Cómo compartir una sesión de programación con IA sin compartir tus claves

1. **Elige el archivo de sesión.** Claude Code los guarda en `~/.claude/projects/` y Codex en `~/.codex/sessions/`. Cada sesión es un archivo `.jsonl`.
2. **Repasa lo que se ha encontrado.** Las claves, las contraseñas, los números de tarjeta y de documento de identidad y las direcciones de correo ya vienen marcados. Los nombres, las direcciones postales y algunos teléfonos son suposiciones: se señalan como tales y se dejan para que decidas tú, con las palabras que rodean a cada uno a la vista.
3. **Léela y añade lo que se haya escapado.** La conversación está debajo de la lista, con cada sustitución señalada. Selecciona el nombre de un cliente o el de un proyecto y quítalo también.
4. **Guarda la copia.** En JSONL, para un programa que lee sesiones; en Markdown, para una incidencia o un documento; o en una sola página web que cualquiera puede abrir. El archivo original no se modifica.

## La versión larga

[Cómo compartir una sesión de programación con IA sin compartir tus secretos](https://abox.tools/es/guias/compartir-una-sesion-de-programacion-con-ia/): Dónde guardan Claude Code y Codex los archivos de sesión, qué hay en uno además de la conversación, cómo quitar claves, contraseñas y nombres antes de compartirlo, y qué hacer si había una clave real.

## También en la caja

- [Censor de texto para IA](https://abox.tools/es/censurar-texto-para-ia/): Cambia nombres, teléfonos, correos y números de cuenta por etiquetas antes de pegar, y vuelve a convertir las etiquetas en las palabras reales en la respuesta.
- [Explorador de números](https://abox.tools/es/visualizar-numeros/): Escribe cualquier número y míralo crecer: una pila de libros, un chorro de agua, un cielo de estrellas, un montón de arena, una cuenta muy larga.
- [Calculadora de aumentos](https://abox.tools/es/calcular-aumentos/): Escribe los números impresos en un telescopio, unos prismáticos, un microscopio o una lupa y mira la vista que dan, a escala.
- [Formateador de JSON](https://abox.tools/es/formatear-json/): JSON, XML, HTML, CSS y YAML, formateados o convertidos. Nada se pega en el servidor de nadie.

## Preguntas

### ¿Se sube mi sesión a alguna parte?

No. El archivo lo lee el JavaScript de esta pestaña, y la página no tiene ninguna función de red de ningún tipo. Su `Content-Security-Policy` nombra todas las direcciones con las que puede contactar, y ninguna es de este sitio. Desconéctate de internet y sigue funcionando.

### ¿Encontrará todos los secretos?

No, y nada que funcione buscando patrones puede hacerlo. Reconoce las claves de unos veinte servicios por cómo empiezan, los valores escritos junto a una palabra como `password` o `token`, los bloques de clave privada, las contraseñas dentro de direcciones web y los números con dígito de control. Una contraseña mencionada en una frase, el nombre de un cliente o un proyecto que nadie debería conocer parecen palabras como las demás. Por eso la conversación está en la misma página que la lista: léela y añade lo que se haya escapado.

### ¿Qué archivos de sesión puede abrir?

Los archivos `.jsonl` que escriben Claude Code y Codex, incluida la estructura antigua de Codex, y una simple lista de mensajes con `role` y `content`, como la que usan casi todas las API de chat. Los registros que no reconoce se cuentan, se conservan en la copia JSONL y se examinan como todo lo demás.

### ¿Solo limpia los mensajes?

No. Un archivo de sesión contiene muchas veces la misma salida de una herramienta por duplicado, una en el mensaje y otra en un campo a su lado, además de tu carpeta de trabajo y la rama en la que estabas. Se busca y se sustituye en cada cadena de cada registro, la muestre la conversación o no.

### ¿Qué pasa con las capturas de pantalla de la sesión?

Se quitan de la copia JSONL salvo que desmarques la casilla, y nunca se escriben en las de Markdown o HTML. Una captura puede enseñar cualquier cosa que hubiera en tu pantalla, y esta página no puede leer una imagen para comprobarlo. Los bloques de razonamiento cifrados se quitan por la misma razón.

### ¿Por qué etiquetas y no rectángulos negros?

Porque la conversación tiene que seguir entendiéndose. La misma dirección es `[EMAIL_1]` todas las veces y otra distinta es `[EMAIL_2]`, así que quien lee puede distinguir a dos personas sin saber quién es ninguna.

### He encontrado una clave real. ¿Basta con quitarla?

No. Cámbiala en el servicio que la emitió. Se envió a un proveedor de modelos con el resto de la conversación y sigue en el archivo original de tu disco, y en cualquier copia de seguridad que tenga. Una copia limpia solo evita que llegue más lejos.

### ¿Es gratis? ¿Necesito una cuenta?

Es gratis, y no hay cuenta, ni inicio de sesión, ni versión de prueba. El sitio lleva publicidad, que es lo que lo paga; a los anuncios no se les da nada sobre tu sesión.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **Una transcripción se muestra como texto, nunca como página.** Lo que leyó un agente venía de webs y de código de otra gente, y una parte puede estar escrita para hacer algo cuando se muestra. Todo lo de una sesión se pone en esta página como simples caracteres. Ningún enlace está activo, ninguna imagen se carga y ningún HTML que contenga se convierte en HTML.
- **En la copia se vuelve a buscar antes de dártela.** Después de sustituir, en el texto terminado se busca otra vez cada valor que marcaste. Si alguno sigue ahí, la página dice cuál y no guarda nada.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega un carácter de tu sesión, la cuenta de lo encontrado ni el nombre del archivo. Cada línea que lee una sesión se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión.** Desconéctate de la red y la herramienta sigue igual, porque nunca hubo dentro de ella ningún paso que pasara por la red. Es la prueba más sencilla de todas.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy y `src/redact.js` para cómo se busca en cada cadena de cada línea, y `src/shared/sensitive-text.js` para los patrones en sí.
