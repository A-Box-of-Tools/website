# Comparador de PDF e imágenes

Dale la versión que enviaste y la que te han devuelto. Hace una lista de cada palabra cambiada en un PDF, o marca cada parte cambiada de una imagen.

> Compara en el navegador dos versiones de un PDF o de una imagen. Mira cada palabra cambiada, añadida, eliminada o movida con su página, o cada parte de una imagen que difiere, recuadrada y numerada. No se sube nada.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/comparar-pdf-e-imagenes/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus archivos se **procesan en tu navegador**. No se suben para procesarlos.

Los dos archivos los abre y los compara el JavaScript de esta pestaña. Lo que la gente compara son contratos, ofertas y diseños que aún no han salido, y siempre por parejas, así que ninguna de las dos versiones se envía a ninguna parte.

- ✗ Sin subidas
- ✗ Sin límite de páginas
- ✗ Sin cuenta
- ✓ Funciona sin conexión
- ✓ Código abierto

## Cómo comparar dos versiones de un PDF o de una imagen

1. **Suelta las dos versiones.** La antigua a la izquierda y la nueva a la derecha, o las dos juntas. Intercámbialas si han caído al revés.
2. **Lee la lista.** En un PDF, cada entrada es una palabra o un pasaje que se ha cambiado, añadido, eliminado o movido. En una imagen, cada una es un lugar numerado.
3. **Pulsa una entrada para verla.** Las dos versiones se abren por ese lugar, con el cambio marcado en cada una.
4. **Guarda lo que necesites.** La lista como archivo de texto, o la imagen nueva con sus recuadros.

## La versión larga

[Cómo comparar dos versiones de un PDF](https://abox.tools/es/guias/comparar-dos-versiones-de-un-pdf/): Encuentra cada palabra que ha cambiado en un contrato, un presupuesto o un informe que te han devuelto. Qué se le escapa a una comparación de palabras, qué hacer con escaneos y firmas, y cómo comparar también el aspecto de una página.

## También en la caja

- [PDF a CSV](https://abox.tools/es/convertir-pdf-a-csv/): Convierte las tablas detectadas de PDF con texto en filas para una hoja de cálculo.
- [Archivo a Markdown](https://abox.tools/es/convertir-archivo-a-markdown/): Convierte un PDF, un documento de Word o una hoja de cálculo en Markdown limpio para tus notas o para una IA. Con títulos, listas y tablas.
- [Extractor de recibos y facturas](https://abox.tools/es/extraer-recibos-facturas/): Lee fotos, revisa campos y recortes y prepara adjuntos comprimidos y totales para tu aplicación de correo.
- [Imágenes a PDF](https://abox.tools/es/imagenes-a-pdf/): Mete tus fotos en un solo documento.

## Preguntas

### ¿Qué se compara exactamente en un PDF?

Las palabras, en orden, y si se cambiaron unas imágenes de las páginas por otras. Con eso se encuentra un número cambiado, una cláusula eliminada y un párrafo que se ha movido. No ve un cambio de tipografía o de color, una línea trazada sobre algo, una firma ni nada que esté dentro de una imagen. Si eso importa, guarda las páginas como imágenes y compáralas aquí.

### ¿Por qué la página se dibuja de forma tan simple?

Dibujar un PDF exactamente como se ve exige un programa grande solo para eso, y este sitio no lleva ninguno. El dibujo pone cada palabra donde está para que puedas encontrarla. Abre el propio archivo para ver qué aspecto tiene.

### Un párrafo ha pasado a la página siguiente. ¿Se marca todo lo que viene después?

No. Las palabras se comparan como un solo texto largo, así que un salto de línea o de página en un sitio nuevo no es un cambio.

### ¿Puede comparar documentos escaneados?

Un escaneo es una imagen de una página sin palabras dentro, y la página te avisa cuando eso es lo que le has dado. Guarda cada página como imagen y compara esas imágenes. Dos escaneos de una misma hoja nunca quedan alineados con exactitud, así que cuenta con muchas diferencias pequeñas.

### ¿Por qué se marcan partes de mi imagen que a mí me parecen iguales?

Volver a guardar un JPEG cambia un poco casi todos los píxeles. El control deslizante fija cuánto de eso se ignora. Muévelo a la derecha hasta que solo queden cambios de verdad, o del todo a la izquierda para verlo todo.

### ¿Y si las dos imágenes no tienen el mismo tamaño?

Si tienen la misma forma, la segunda se redimensiona para que coincida. Si se añadieron filas, como cuando aparece un banner en una página web, el resto se vuelve a alinear antes. En los demás casos se comparan desde la esquina superior izquierda, y la página lo dice.

### ¿Se suben mis archivos?

No. Los lee el JavaScript de esta pestaña, y la página no tiene ninguna función de red de ningún tipo. Funciona con la red desconectada.

### ¿Es gratis? ¿Hay algún límite?

Es gratis, sin cuenta y sin límite de páginas. Una imagen puede tener hasta 50 millones de píxeles. El sitio lleva publicidad, que es lo que lo paga; a los anuncios no se les da nada sobre tus archivos.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **Ninguno de los dos archivos se modifica.** Solo se leen. La lista y la imagen marcada son archivos nuevos, que se crean cuando los pides.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega una palabra, un píxel, un nombre de archivo ni la cuenta de los cambios. Cada línea que lee un archivo se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión.** Desconéctate de la red y la herramienta sigue igual, porque nunca hubo dentro de ella ningún paso que pasara por la red. Es la prueba más sencilla de todas.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy y `src/compare-words.js` y `src/compare-pixels.js` para las dos comparaciones.
