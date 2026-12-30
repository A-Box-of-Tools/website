# Archivo a Markdown

Convierte un PDF, un documento de Word o una hoja de cálculo en Markdown limpio para tus notas o para una IA. Con títulos, listas y tablas.

> Convierte un PDF, .docx o .xlsx a Markdown en el navegador. Conserva títulos, listas, tablas, enlaces y notas al pie, y te dice qué ha dejado fuera. Para notas, wikis y prompts de IA. Las páginas escaneadas no tienen texto que convertir. No se sube nada.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/convertir-archivo-a-markdown/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus archivos se **procesan en tu navegador**. No se suben para procesarlos.

El archivo lo abre y lo convierte el JavaScript de esta pestaña. Casi todo el que quiere Markdown está a punto de elegir qué puede ver una IA, y esa elección vale poco si el archivo entero ya se ha mandado a un conversor.

- ✗ Sin subidas
- ✗ Sin límite de páginas
- ✗ Sin cuenta
- ✓ Funciona sin conexión
- ✓ Código abierto

## Cómo convertir un archivo a Markdown

1. **Suelta el archivo.** Un PDF, un `.docx` o un `.xlsx`. Si son varios a la vez, se convierten uno tras otro.
2. **Lee lo que se ha dejado fuera.** Encima del resultado se cuentan las imágenes, los comentarios, las eliminaciones con control de cambios, las hojas ocultas y las páginas sin texto.
3. **Repasa el resultado.** Sobre todo con un PDF, donde los títulos y las tablas se deducen de cómo está dispuesta la página.
4. **Cópialo o guárdalo.** Como archivo `.md`, o todos juntos en un ZIP.

## La versión larga

[Cómo convertir un documento a Markdown](https://abox.tools/es/guias/convertir-un-documento-a-markdown/): Saca Markdown limpio de un PDF, .docx o .xlsx para notas, una wiki o un prompt de IA. De qué archivo partir, qué se pierde, cómo comprobar tablas y títulos, y qué hacer con un escaneo.

## También en la caja

- [Extractor de recibos y facturas](https://abox.tools/es/extraer-recibos-facturas/): Lee fotos, revisa campos y recortes y prepara adjuntos comprimidos y totales para tu aplicación de correo.
- [Imágenes a PDF](https://abox.tools/es/imagenes-a-pdf/): Mete tus fotos en un solo documento.
- [Escáner de documentos](https://abox.tools/es/escanear-documentos/): Fotografía la hoja. Te devuelve algo que parece escaneado.
- [Copia de documento de identidad](https://abox.tools/es/copiar-documento-de-identidad/): Las dos caras de la tarjeta, en una hoja, a su tamaño real.

## Preguntas

### ¿Puede convertir un PDF escaneado?

No. Un escaneo es una imagen de una página, y esta página lee texto. Te avisa cuando un PDF, o alguna de sus páginas, no tiene. Si tu escáner o tu programa de PDF puede reconocer texto, hazlo primero y convierte el archivo nuevo.

### ¿Qué archivos admite?

PDF, Word (`.docx`) y Excel (`.xlsx`), también con macros, que se ignoran. Los archivos antiguos `.doc` y `.xls` hay que guardarlos antes en el formato nuevo, y si hay una contraseña hay que quitarla antes.

### ¿Por qué está mal un título o una tabla?

Un PDF no dice qué es un título, una lista o una tabla. Solo tiene letras en sitios de una página, así que eso se deduce: las letras más grandes son un título, y las piezas que se alinean son una tabla. La mayoría de los informes salen bien. Las páginas de revista y los formularios, muchas veces no. Si tienes el archivo de Word, convierte ese.

### ¿Qué pasa con las imágenes y los gráficos?

Se dejan fuera y se cuentan. Si una imagen de un documento de Word tiene una descripción, se pone en su lugar.

### ¿Qué hace con el control de cambios y los comentarios?

Obtienes el documento como si se hubieran aceptado todos los cambios. El texto eliminado, el texto oculto y los comentarios se dejan fuera, para que no se los entregues a alguien por accidente, y se te dice cuántos había.

### ¿Se conservan las fórmulas de una hoja de cálculo?

Obtienes el resultado que Excel guardó con cada fórmula, y no la fórmula. Las fechas se escriben como año-mes-día y los porcentajes conservan su signo. Las hojas y las filas ocultas se dejan fuera y se cuentan.

### ¿Se sube mi archivo?

No. Lo convierte el JavaScript de esta pestaña, y la página no tiene ninguna función de red de ningún tipo. Funciona con la red desconectada. Si pegas el resultado en un chat de IA, es ahí donde sale de tu dispositivo.

### ¿Es gratis? ¿Hay algún límite?

Es gratis, sin cuenta y sin límite de páginas. De un libro de Excel salen como máximo 300.000 celdas. El sitio lleva publicidad, que es lo que lo paga; a los anuncios no se les da nada sobre tu archivo.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **Nada del archivo se ejecuta ni se muestra como página.** Las macros ni siquiera se abren. El resultado es texto sin formato en un cuadro, y el HTML que hubiera escrito en el documento se escapa, así que sigue siendo texto lo pegues donde lo pegues.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega una palabra del archivo, su nombre ni su longitud. Cada línea que lee un archivo se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión.** Desconéctate de la red y la herramienta sigue igual, porque nunca hubo dentro de ella ningún paso que pasara por la red. Es la prueba más sencilla de todas.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy y `src/from-pdf.js`, `src/from-word.js` y `src/from-excel.js` para cómo se lee cada tipo de archivo.
