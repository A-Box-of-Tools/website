# Censor de texto para IA

Cambia nombres, teléfonos, correos y números de cuenta por etiquetas antes de pegar, y vuelve a convertir las etiquetas en las palabras reales en la respuesta.

> Sustituye nombres, teléfonos, correos, direcciones y números de cuenta por etiquetas como [NAME_1] antes de pegar un texto en ChatGPT, Claude o DeepSeek, y pega después la respuesta para recuperar las palabras reales. En tu navegador, sin subir nada.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/censurar-texto-para-ia/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus textos se **procesan en tu navegador**. No se suben para procesarlos.

Esta página existe para que un nombre no llegue al servidor de otra gente, así que sería una broma de mal gusto que mandara uno al nuestro. En tu texto busca el JavaScript de esta pestaña. No hay en ella ninguna función de red, ni ningún modelo detrás, ni se guarda copia alguna cuando la cierras.

- ✗ Sin subidas
- ✗ Sin cuenta
- ✗ Sin ningún modelo
- ✓ Funciona sin conexión
- ✓ Código abierto

## Cómo usar ChatGPT sin darle los datos de nadie

1. **Pega tu texto.** Un correo, una cláusula de un contrato, una incidencia de soporte, una fila de una hoja de cálculo. O suelta un archivo de texto.
2. **Revisa la lista y lee el texto limpio.** De entrada se sustituye todo lo encontrado. Desmarca lo que la IA necesite saber y añade lo que se haya escapado: escríbelo, o selecciónalo en el texto limpio.
3. **Cópialo en la IA.** Una línea al final le pide al modelo que deje las etiquetas como están. No cierres esta pestaña.
4. **Pega aquí la respuesta.** Las etiquetas vuelven a ser las palabras reales, cada una resaltada para que veas qué se ha puesto y dónde. Para una segunda pregunta, cambia el texto de arriba: la misma persona conserva la misma etiqueta.

## La versión larga

[Cómo pegar un texto en una IA sin darle los nombres](https://abox.tools/es/guias/pegar-texto-en-una-ia-sin-nombres/): Cómo cambiar nombres, teléfonos y números de cuenta por etiquetas antes de preguntar a ChatGPT, Claude o DeepSeek, cómo recuperar las palabras reales en la respuesta y qué no puede quitar por ti una herramienta.

## También en la caja

- [Explorador de números](https://abox.tools/es/visualizar-numeros/): Escribe cualquier número y míralo crecer: una pila de libros, un chorro de agua, un cielo de estrellas, un montón de arena, una cuenta muy larga.
- [Calculadora de aumentos](https://abox.tools/es/calcular-aumentos/): Escribe los números impresos en un telescopio, unos prismáticos, un microscopio o una lupa y mira la vista que dan, a escala.
- [Formateador de JSON](https://abox.tools/es/formatear-json/): JSON, XML, HTML, CSS y YAML, formateados o convertidos. Nada se pega en el servidor de nadie.
- [Conversor de YAML a JSON](https://abox.tools/es/convertir-yaml-a-json/): Los dos sentidos, y te dice lo que cuesta cada uno. Nada de esto se pega en el servidor de otro.

## Preguntas

### ¿Se envía mi texto a alguna parte?

No. Lo examina el JavaScript de esta pestaña, y la página no tiene ninguna función de red de ningún tipo. Su `Content-Security-Policy` nombra todas las direcciones con las que puede contactar, y ninguna es de este sitio. Desconéctate de internet y sigue funcionando.

### ¿Encontrará todos los nombres?

No. Busca patrones, y nada en las letras de un nombre dice que lo sea. En inglés encuentra un nombre después de un tratamiento, un saludo, una despedida o un rótulo como `Name:`, y en chino después de palabras como 姓名 o antes de 先生. Esas pistas solo están en inglés y en chino. En cualquier otro idioma, también en español, los nombres y las direcciones se escapan, así que añádelos tú. Un nombre en mitad de una frase normalmente se le escapa. Los números con una forma fija, como los de tarjetas, cuentas bancarias y documentos de identidad, y las direcciones de correo, se encuentran con mucha más fiabilidad. Lee el texto limpio antes de copiarlo.

### ¿Por qué etiquetas y no simplemente huecos?

Porque el modelo tiene que saber quién es quién. Si una carta menciona a un inquilino y a un casero, dos huecos los convierten en una sola persona, mientras que `[NAME_1]` y `[NAME_2]` los mantienen separados. Las etiquetas son también lo que permite deshacer el cambio en la respuesta.

### ¿Y si la IA cambia una etiqueta?

Los modelos las deforman un poco. Esta página reconoce una etiqueta a la que le faltan los corchetes, con corchetes chinos, en minúsculas o con una barra invertida delante del guion bajo. Si en la respuesta hay una etiqueta que nunca se repartió, la página lo dice y la deja como está.

### ¿Puedo hacer una segunda pregunta sobre las mismas personas?

Sí. Cambia el texto del paso 1. Un valor que ya se ha copiado una vez conserva su etiqueta hasta que cierres la pestaña o pulses Empezar de nuevo, y se encuentra en el texto nuevo esté donde esté.

### ¿Y si cierro la pestaña antes de que llegue la respuesta?

Las etiquetas se pierden, salvo que las hayas guardado. Debajo de la respuesta hay un botón que las escribe en un archivo y otro que vuelve a abrir ese archivo. Contiene todo lo que quitaste, así que trátalo como al original.

### ¿Queda anónimo el texto después?

No necesariamente. «La persona que gobernaba un pueblo pequeño y dimitió en mayo» es una sola, sin ningún nombre en la frase. Esta página quita datos; si lo que queda sigue señalando a alguien tienes que juzgarlo tú y, en un trabajo sujeto a una política o a una ley, quien sea responsable de ella.

### ¿Es gratis? ¿Necesito una cuenta?

Es gratis, y no hay cuenta, ni inicio de sesión, ni versión de prueba. El sitio lleva publicidad, que es lo que lo paga; a los anuncios no se les da nada sobre tu texto.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **La lista de quién es quién no sale de la pestaña.** Qué etiqueta representa a qué persona se guarda en memoria, y al cerrar la pestaña se olvida. Solo se escribe si pulsas «Guardar las etiquetas», y entonces únicamente en un archivo de tu propio disco.
- **Lo que pegas en otro sitio depende de ese otro sitio.** Esta página quita los datos. Lo que el servicio de IA haga con el texto que queda es cosa tuya y de ese servicio, y una historia puede identificar a alguien aunque no quede ni un nombre.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega un carácter de tu texto ni la cuenta de lo encontrado. Cada línea que lo lee se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión.** Desconéctate de la red y la herramienta sigue igual, porque nunca hubo dentro de ella ningún paso que pasara por la red. Es la prueba más sencilla de todas.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy y `src/labels.js` para cómo se reparte una etiqueta y cómo recupera la respuesta sus palabras, y `src/shared/sensitive-text.js` para los patrones en sí.
