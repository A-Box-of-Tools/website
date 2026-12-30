# Verificador de credenciales de contenido

Lee el registro firmado que llevan algunas imágenes: quién lo firmó, si se usó IA y si algo ha cambiado desde entonces. Tu imagen no sale de tu dispositivo.

> Comprueba en el navegador las credenciales de contenido (Content Credentials) de una imagen: quién la firmó, si el registro dice que la hizo una IA y si ha cambiado desde entonces. Coteja la firma con la lista de confianza del C2PA. Sin subir nada.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/comprobar-credenciales-de-contenido/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus imágenes se **procesan en tu navegador**. No se suben para procesarlos.

La imagen se lee y su firma se comprueba en esta pestaña, con la biblioteca del propio proyecto C2PA. La lista de firmantes aprobados forma parte de la página, así que no se le pregunta a nadie por tu imagen. La biblioteca ocupa unos 4,5 MB y solo se carga cuando una imagen tiene credenciales que comprobar.

- ✗ Sin subidas
- ✗ Sin suposiciones
- ✗ Sin cuenta
- ✓ Comprueba la firma
- ✓ Código abierto

## Cómo comprobar las credenciales de contenido de una imagen

1. **Consigue el archivo original.** Pide el archivo mismo, o descárgalo de donde se publicó por primera vez. Una captura de pantalla nunca tiene credenciales.
2. **Suéltalo en la página.** JPEG, PNG, WebP, AVIF, HEIC, TIFF o GIF.
3. **Lee la respuesta, y después quién firmó.** Un registro vale lo que vale quien lo firma. La página dice si el firmante está en la lista de confianza del C2PA.
4. **Sigue el historial.** Aparece cada programa que firmó la imagen, con lo que dice que hizo, empezando por el más antiguo.

## La versión larga

[Cómo saber si una imagen está hecha con IA](https://abox.tools/es/guias/saber-si-una-imagen-esta-hecha-con-ia/): Qué probar, en qué orden y cuánto vale cada respuesta: las credenciales de contenido, las notas que quedan en el archivo, buscar la primera copia y por qué el porcentaje de un detector de IA no es una prueba.

## También en la caja

- [Visor DICOM](https://abox.tools/es/visor-dicom/): TC, resonancia, radiografía y ecografía, con la ventana, la cabecera y las medidas.
- [Imagen a ICO](https://abox.tools/es/crear-favicon/): Entra una imagen. Salen todos los tamaños que piden un navegador, Windows o un Mac.
- [Imagen a data URI](https://abox.tools/es/imagen-a-base64/): La imagen entera en una línea de texto, lista para pegarla en tu CSS o tu HTML.
- [SVG a imagen](https://abox.tools/es/convertir-svg-a-png/): Di el tamaño. Un vector no tiene ninguno propio que perder.

## Preguntas

### ¿Puede decirme esto si una imagen se hizo con IA?

Solo si lo dice el archivo. Algunos generadores de IA firman sus imágenes y escriben en el registro que las hizo una IA, y eso es lo que lee esta página. Si el archivo no dice nada, esta página no lo sabe, y te lo dice. No mira la imagen para adivinarlo.

### ¿Qué son las credenciales de contenido?

Un registro firmado dentro de un archivo, hecho según un estándar abierto llamado C2PA. En inglés se llaman Content Credentials. Dice qué programa hizo la imagen, qué se le hizo y quién la firmó. Si la imagen se cambia después, la firma deja de encajar, y eso se puede ver.

### ¿Por qué mi imagen hecha con IA no muestra credenciales?

Muchos generadores no añaden ninguna. Las de los que sí las añaden se pierden con facilidad: una captura de pantalla no tiene, y muchas webs y aplicaciones de mensajería crean un archivo nuevo, más pequeño, y las dejan fuera. Prueba con el archivo tal como lo descargaste la primera vez.

### ¿Qué significa que el firmante no está en la lista?

La imagen no ha cambiado desde que se firmó, pero nadie ha respondido por el firmante. Cualquiera puede hacer un certificado que diga el nombre que sea. También puede ser una empresa de verdad cuyas imágenes más antiguas se firmaron antes de que existiera esta lista.

### ¿Se pueden falsificar las credenciales de contenido?

El registro no se puede cambiar sin romper la firma. Pero sí se puede quitar, y un firmante puede escribir algo que no es verdad. Alguien también puede fotografiar una pantalla con una cámara que firma sus imágenes. Un registro válido te dice quién afirma algo. Creerlo o no es cosa tuya.

### ¿Encuentra marcas de agua invisibles como SynthID?

No. Esas están ocultas en la propia imagen, y solo la empresa que las hizo puede buscarlas. Esta página lee el registro que se guarda junto a la imagen.

### ¿Encuentra otros indicios de IA?

Dos, cuando no hay credenciales: una nota estándar que dice que se usó IA y los ajustes que los programas de Stable Diffusion guardan en un PNG. Ninguno está firmado, así que la página dice «probablemente».

### ¿Se sube mi imagen?

No. Se lee y se comprueba en esta pestaña. La página carga su propio verificador y su propia lista de confianza, y no envía nada. Por eso mismo no pregunta si un certificado se ha retirado desde entonces.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **A nadie se le dice qué imagen has comprobado.** Algunos registros se guardan en línea, y un certificado se puede consultar a la empresa que lo emitió. Cualquiera de las dos cosas le diría a alguien que tienes esta imagen. Esta página no hace ninguna, y lo dice cuando eso deja algo sin comprobar.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega tu imagen, su nombre ni lo que dice su registro. Cada línea que lee una imagen se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión, después de la primera comprobación.** El verificador se carga la primera vez que una imagen tiene credenciales, y a partir de ahí el navegador lo conserva. Desde entonces puedes desconectarte y comprobar más imágenes. Después de una actualización de esta página se vuelve a cargar una vez.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy, `src/verify.js` para cómo se carga la biblioteca y qué se le permite hacer, y `src/story.js` para cómo se convierte su informe en la respuesta que lees.
