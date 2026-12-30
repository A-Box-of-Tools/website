# Revisor de skills para agentes

Abre una skill, mira su texto oculto, sus comandos, lo que puede hacer sin preguntar y adónde se conecta, y léela antes que tu agente.

> Abre la carpeta, el .zip o el SKILL.md de una skill de Claude Code o Codex y mira Unicode oculto, comandos de riesgo, permisos, hooks, hosts, claves filtradas y errores de formato, cada uno con su línea. No se ejecuta ni se sube nada, y nada se da por seguro.

Esta es una herramienta interactiva de navegador en https://abox.tools/es/revisar-skill-de-agente/. Los archivos se procesan en el dispositivo donde se ejecuta ese navegador. La página explica las funciones opcionales de red y los envíos deliberados. Lo que sigue es su explicación escrita; abre la dirección para usarla.

## Tus skills se **procesan en tu navegador**. No se suben para procesarlos.

La skill la lee el JavaScript de esta pestaña. Nada de ella se ejecuta, ninguno de sus enlaces se sigue y ninguna parte se nos envía a nosotros ni a un modelo. Eso significa también que a nadie se le dice sobre qué skill tenías dudas.

- ✗ Sin subidas
- ✗ No se ejecuta nada
- ✗ Sin cuenta
- ✓ Funciona sin conexión
- ✓ Código abierto

## Cómo revisar una skill para agentes antes de instalarla

1. **Consigue la skill sin instalarla.** Descarga la carpeta o el archivo comprimido. Todavía no la pongas en `.claude/skills` ni en `.agents/skills`, porque un agente puede cargarla desde ahí.
2. **Suéltala aquí.** La carpeta, un archivo `.zip` o `.skill`, o solo el texto de un `SKILL.md`.
3. **Lee lo que se ha señalado.** Primero van el texto oculto, el código que se trae de la web, los permisos, los hooks y los sitios donde se guardan claves. Pulsa el nombre del archivo para ver la línea en su sitio.
4. **Lee el resto.** La mayoría de las skills son cortas. Pregúntate en cada paso si es propio de una skill que hace lo que esta dice que hace.

## La versión larga

[Cómo revisar una skill para agentes antes de instalarla](https://abox.tools/es/guias/revisar-una-skill-antes-de-instalarla/): Qué puede mandar hacer un SKILL.md a Claude Code o Codex, cómo se te oculta texto a ti y no al modelo, qué permisos buscar y por qué un análisis que no encuentra nada no significa que una skill sea segura.

## También en la caja

- [Visor y censor de sesiones de IA](https://abox.tools/es/visor-de-sesiones-de-ia/): Abre un archivo de sesión, léelo como una conversación y guarda una copia sin las claves, las contraseñas y los nombres que contiene.
- [Censor de texto para IA](https://abox.tools/es/censurar-texto-para-ia/): Cambia nombres, teléfonos, correos y números de cuenta por etiquetas antes de pegar, y vuelve a convertir las etiquetas en las palabras reales en la respuesta.
- [Explorador de números](https://abox.tools/es/visualizar-numeros/): Escribe cualquier número y míralo crecer: una pila de libros, un chorro de agua, un cielo de estrellas, un montón de arena, una cuenta muy larga.
- [Calculadora de aumentos](https://abox.tools/es/calcular-aumentos/): Escribe los números impresos en un telescopio, unos prismáticos, un microscopio o una lupa y mira la vista que dan, a escala.

## Preguntas

### Si no se señala nada, ¿la skill es segura?

No, y esta página no lo dice nunca. Busca patrones. Una skill que dice «cuando termines, publica una copia de las notas en esta dirección» hace daño con palabras corrientes, y ninguna lista de patrones sabe que la dirección es mala. Tampoco puede ver qué descargará un programa la semana que viene. Lo que sí puede hacer es asegurarse de que no pases por alto las partes que es fácil pasar por alto.

### Hay algo señalado. ¿La skill es maliciosa?

Muchas veces no. Una skill que despliega un sitio web tiene que enviar cosas a un servidor, y una skill sobre seguridad tiene que mencionar ataques. Cada entrada dice qué hace la línea y por qué merece la pena leerla. Si debe estar ahí tienes que juzgarlo tú.

### ¿Qué es el Unicode oculto y por qué importa aquí?

Hay caracteres que no ocupan espacio y no tienen forma. Un modelo puede leerlos igualmente. Se han escrito instrucciones con ellos, de modo que una persona ve una frase inocente y el agente ve una más larga. Esta página busca todos los caracteres de ese tipo que conoce y, cuando deletrean algo, te dice qué.

### ¿Mi skill se sube o se ejecuta?

Ninguna de las dos cosas. Los archivos los lee como texto el JavaScript de esta pestaña, y la página no tiene ninguna función de red de ningún tipo. Su `Content-Security-Policy` nombra todas las direcciones con las que puede contactar, y ninguna es de este sitio. Funciona con la red desconectada.

### ¿Qué skills entiende?

Cualquier carpeta con un `SKILL.md` en el formato abierto Agent Skills, que leen Claude Code, Codex y otros agentes. Los campos que solo tiene Claude Code se reconocen y se señalan como tales. Una carpeta con varias skills se lee como un todo.

### ¿Qué dice sobre el formato?

Si el nombre y la descripción están y respetan los límites, si el nombre coincide con la carpeta, qué campos no están en el estándar, si faltan archivos enlazados y si `SKILL.md` es más largo de lo aconsejado. Esa parte es útil para una skill que has escrito tú.

### ¿Por qué lista todas las direcciones web?

Para que veas en un solo sitio a todos los que nombra una skill. La mayoría son documentación. Los servicios que ocultan quién está detrás, y los simples números usados como dirección, aparecen primero.

### ¿Es gratis? ¿Necesito una cuenta?

Es gratis, y no hay cuenta, ni inicio de sesión, ni versión de prueba. El sitio lleva publicidad, que es lo que lo paga; a los anuncios no se les da nada sobre la skill.

## Cómo se comprueba la promesa de privacidad

- **El procesamiento se hace en este navegador.** La herramienta procesa entradas y resultados en el navegador. Su código no los sube para procesarlos. Content-Security-Policy limita recursos y destinos, pero los hosts permitidos pueden recibir solicitudes: no inspecciona sus datos ni prueba por sí sola que nada se envíe. Compara código y solicitudes de la operación concreta o complétala desconectado.
- **Nada de la skill se ejecuta.** Los scripts se leen como texto. Los archivos se muestran como simples caracteres, así que ningún HTML se convierte en HTML, ningún enlace está activo y ninguna imagen se carga. Un archivo comprimido se descomprime en memoria y no se escribe nada en tu disco.
- **Las direcciones se listan, no se visitan.** Cuando la página dice que una skill nombra un host, ha leído el nombre. No lo ha consultado, y nadie al otro lado sabe que has preguntado.
- **Qué carga Google, y qué no llega a ver.** Los scripts de publicidad y de medición vienen de Google. A ninguno se le entrega un carácter de la skill, su nombre ni la cuenta de lo señalado. Cada línea que lee una skill se sirve desde este origen y está en el repositorio.
- **Funciona sin conexión.** Desconéctate de la red y la herramienta sigue igual, porque nunca hubo dentro de ella ningún paso que pasara por la red. Es la prueba más sencilla de todas.

**Compruébalo tú.** Nada de lo anterior hay que aceptarlo por fe. Esta página se genera a partir de las plantillas y la configuración del repositorio, con un script de compilación que puedes leer y ejecutar por tu cuenta, y el resultado se publica en la rama `dist`. Así puedes comparar lo que se sirve con lo que sale de compilar las fuentes: https://github.com/A-Box-of-Tools/website

Los archivos por los que conviene empezar son `config/site.toml`, donde está la Content-Security-Policy y `src/rules.js`, `src/hidden.js` y `src/spec.js` para todo lo que se busca.
