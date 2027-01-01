# Juegos de cuaderno

Juegos de papel y lápiz. Se juegan en línea con un enlace de invitación, contra la máquina en tres niveles o en multijugador local, pasándose el dispositivo. Stop y Dibuja y adivina son solo en línea.

## Picas y Fijas

De 2 a 3 jugadores. Adivina el número de cuatro dígitos diferentes de cada rival antes de que descubran el tuyo.

- **Fija**: el dígito está en el número y en la posición correcta.
- **Pica**: el dígito está en el número, pero en otra posición.

Ejemplo: si el secreto es `5281` y pruebas `5831`, obtienes 2 fijas (5 y 1) y 1 pica (8). El número puede empezar por 0.

Entre tres, cada intento se prueba contra los dos rivales a la vez y todos ven las respuestas. Gana quien descubra a todos sus rivales. Se juega la misma cantidad de turnos: si varios lo logran en la misma ronda, es empate.

## Cuadritos

De 2 a 4 jugadores. También conocido como Timbiriche o *Dots and Boxes*. Por turnos, cada jugador dibuja una línea de la cuadrícula. Quien pone la última línea de un cuadrito se lo queda y juega otra vez. El borde de la hoja ya cuenta como línea: en una esquina bastan dos y contra una pared, tres. Gana quien tenga más cuadritos al llenar la hoja (5×5, 7×7 o 10×10).

## Stop

De 2 a 8 jugadores, cada uno en su dispositivo. También conocido como Tutti Frutti o Basta. Sale una letra y todos escriben a la vez una palabra por categoría. Quien llena la hoja dice ¡Stop! y nadie escribe más; si nadie lo logra, se cierra al acabarse el tiempo.

- El juego anula las palabras vacías y las que no empiezan por la letra (no distingue tildes, y `La Habana` sirve con L y con H).
- Las dudosas van a votación: una palabra se anula si está en contra más de la mitad de quienes no la escribieron. Entre dos, decide el rival.
- Al votar, el juego señala las palabras que están en su repertorio, y al final sugiere una que servía a quien dejó vacío. El repertorio ayuda, pero no decide.
- Una palabra única vale 100 puntos y una repetida, 50.
- Quien crea la sala elige categorías, cantidad de letras y tiempo, y puede seguir sin alguien que perdió la conexión.

## Dibuja y adivina

De 2 a 8 jugadores, cada uno en su dispositivo. Por turnos, uno elige una de tres palabras y la dibuja con el dedo mientras los demás escriben qué es.

- De tres en adelante compiten: adivinar vale de 50 a 100 puntos según la rapidez, y quien dibuja gana hasta 80 según cuántos adivinen.
- Entre dos los puntos serían siempre iguales, así que juegan en equipo y suman juntos.
- No importan las tildes, los artículos ni el plural. A mitad de tiempo aparece una letra, y otra cuando queda un cuarto.

## Ahorcado

De 2 a 8 jugadores. Todos adivinan la misma palabra al mismo tiempo, cada uno con su muñeco, sin ver las letras de los demás. En línea, la palabra la pone un jugador por turnos o el juego. En multijugador local, uno la pone y los demás adivinan juntos.

- Adivinar vale 100 puntos, menos 10 por cada fallo; el primero suma 20 más.
- Quien pone la palabra gana hasta 60, según cuántos no la descubran.

## Sopa de letras

De 2 a 8 jugadores, en línea o contra la máquina. Todos buscan en la misma sopa y cada palabra es de quien la encuentre primero. Vale un punto por letra.

## Guayabita

De 2 a 8 jugadores, con un dado. Cada uno pone el dinero que quiera para apostar (no tiene que ser igual) y deja una base en el pozo. Durante la partida puede agregar más. En su turno lanza el dado:

- **1**: pone una base en el pozo.
- **6**: toma una base del pozo.
- **De 2 a 5**: puede apostar todo el pozo o una parte y lanzar otra vez. Si saca un número mayor, gana lo apostado; si es igual o menor, lo pone en el pozo.

Solo se puede apostar lo que se alcanza a pagar. Si el pozo queda vacío, todos ponen otra base. Quien se queda sin dinero puede agregar más o seguir lanzando y volver con un 6. Si uno solo se queda con todo, se espera a ver si alguien agrega (30 segundos en línea). Al completar las vueltas gana quien más dinero haya ganado, aunque otro haya puesto más; lo que quede en el pozo se reparte por igual. Al final salen las cuentas de quién le paga a quién, sumando las revanchas; la página no mueve dinero. Se juega a 5, 10 o 20 vueltas, o sin límite: hasta que alguien se quede con todo el dinero, incluido el pozo, o hasta que todos quieran terminar (en línea no se espera a quien dejó pasar su turno). 

En línea el dado se sortea entre todos los dispositivos (`comun/sorteo.js`): cada uno fija sus números al entrar, publicando solo una huella SHA-256, y revela uno en cada lanzamiento. El dado sale de mezclarlos, así que nadie puede escogerlo ni saberlo antes de apostar. Cada dispositivo comprueba además el dado, lo apostado y el dinero de todos, y avisa si algo no coincide. Si el número de alguien no llega en 8 segundos se lanza sin él, y al final se dice cuántas veces pasó: por ahí alguien con conocimientos técnicos podría descartar un resultado, pero queda a la vista.

## Cuatro en línea

De 2 a 3 jugadores. Las fichas caen por la columna que elijas y gana quien alinee cuatro. Entre dos, el tablero es de 7 columnas por 6 filas; entre tres, de 9 por 7.

## Dominó

De 2 a 4 jugadores, con las 28 fichas y 7 para cada uno. Se juega una sola mano o hasta 50 o 100 puntos.

- Sale el doble más alto. En las manos siguientes sale quien ganó la anterior, con la ficha que quiera.
- Quien no puede poner roba hasta poder. Si no hay pozo, como entre cuatro, pasa.
- Gana la mano quien se quede sin fichas y suma los puntos que les quedaron a los demás. Si se tranca, gana quien tenga menos puntos; con empate, nadie suma.

## Teléfono Roto

De 3 a 8 jugadores con micrófono, en línea o pasándose un mismo dispositivo.

- El juego sortea el orden y una frase que solo ve el primero. La graba en 10 segundos como máximo.
- Cada quien oye una sola vez lo que grabó el anterior, con la llamada dañada, espera 4 segundos y graba lo que entendió. En línea hay 45 segundos para escuchar y 60 para grabar; quien no alcance pierde el turno y la cadena sigue.
- Al final se muestra la frase y se puede oír cada grabación, tal como se dijo y tal como la oyó el siguiente.
- La dificultad cambia el daño. En los tres niveles la voz se parte en pedacitos que suenan al revés y se oye gente hablando encima (la misma voz, invertida). **Fácil** lo hace poco y suena detrás de una pared o por teléfono; **Normal** sube todo y agrega cambio de velocidad, cortes o eco; **Caótico** suma radio, soplo y cortes seguidos. Son efectos de Web Audio, sin IA, en `telefono-roto/distorsion.js`.

Cómo viajan los audios: el dispositivo convierte la voz a un formato propio de 8 KB por segundo, que suena igual en todos los navegadores, y la entrega cifrada solo a quien le toca oírla. A los demás no les llega hasta el final. No quedan en ningún servidor propio: se guardan en la pestaña y se borran al empezar otra ronda, al salir después del final, a los 15 minutos de terminar o al cerrar la pestaña.

Límites: quien creó la sala tiene la frase en su dispositivo, aunque no la vea, y nadie puede impedir que otra persona grabe la pantalla o el parlante. Los servidores MQTT son públicos y gratuitos, sin garantía de velocidad; si las grabaciones llegaran a demorarse, haría falta un servidor propio, sea MQTT o de archivos temporales.

Para probarlo sin otras personas, elige «Multijugador local», o abre la sala en tres pestañas. El micrófono solo funciona en `https` o en `localhost`.

## Aros en el agua

De 1 a 8 jugadores; dos en multijugador local. Es el juguete de los dos botones: cada uno empuja el agua de su lado para encholar ocho aros en tres palitos.

- Un toque empuja un poco y varios seguidos, más. Los aros encholados se levantan y se ladean con el agua, pero ya no se salen.
- Cada jugador tiene su tanque. Gana quien enchole los ocho primero o quien lleve más al acabarse el tiempo (1, 2 o 3 minutos). En solitario no hay límite y se guarda el mejor tiempo.
- La máquina no simula el agua: enchola uno cada cierto tiempo, según el nivel.

## Pinball

De 1 a 8 jugadores; de 2 a 4 en multijugador local, donde se turnan una bola. Son tres bolas por persona, en una mesa propia inspirada en los pinball de computador.

- Se juega con los botones, tocando cada mitad de la mesa, o con Z y M o las flechas; espacio lanza.
- Los planetas dan 100 puntos, los blancos 250 y las gomas 10. Tumbar los tres blancos de un lado da 2.500. Encender las tres luces de arriba multiplica todo, hasta por 5.
- Durante los primeros 12 segundos en el campo, si la bola se cae vuelve al lanzador, una vez por bola.
- En línea cada uno juega en su mesa y se ven los puntos de los demás. Gana quien sume más cuando todos terminen, o a los 8 minutos.

## Tangram

De 1 a 8 jugadores; de 2 a 4 en multijugador local. Hay que cubrir una silueta con las siete piezas, sin huecos y sin encimarlas.

- **Clásico** (solo): 23 siluetas, de la más fácil a la más difícil. Las geométricas quedan al final porque no dejan ver ninguna pieza suelta. Pistas ilimitadas.
- **Contrarreloj** (solo): cuántas se arman en 3, 5 o 10 minutos. Cada pista cuesta 15 segundos.
- **Duelo**: la misma silueta para todos, a 1, 3 o 5 rondas. En línea gana quien la complete primero; en un solo dispositivo se juega por turnos y gana el mejor tiempo.
- **Creativo**: por turnos, cada quien inventa una figura y los demás la arman. Dan 3, 2 y 1 puntos según el orden, y 1 a quien la inventó si alguien la resuelve.
- Las piezas se arrastran, giran de a 45° y encajan solas al soltarlas cerca de un borde o un vértice. También se juega con teclado.
- Vale cualquier forma de cubrir la silueta: se comprueba el área, no la posición de cada pieza (`tangram/geometria.js`). Perdona hasta un 2 % sin cubrir y una figura completa un poco corrida.
- Para agregar una figura, ponla en `tangram/figuras.js`; las pruebas avisan si no calza.

## Culebrita

De 1 a 4 jugadores; dos en multijugador local. Se maneja deslizando el dedo, con los botones o con el teclado.

- En solitario se juega hasta chocar y se guarda la mejor marca.
- Entre varios, todas las culebras están en el mismo tablero y cada manzana vale un punto. Quien choca pierde 3 puntos y vuelve a salir chiquita a los 2 segundos. Gana quien tenga más puntos al final.
- En línea no hay velocidad rápida, porque los giros tardan un momento en llegar a quien creó la sala.

## Buscaminas

De 1 a 8 jugadores, con tableros de 9×9 (10 minas), 9×14 (21) y 10×18 (34). Todos se pueden resolver sin adivinar.

- Se toca para abrir y se deja presionado para marcar. Tocar un número que ya tiene sus minas marcadas abre las demás celdas de alrededor.
- En solitario, una mina termina la partida y se guarda el mejor tiempo por tablero.
- Entre varios es una carrera con el mismo tablero para todos: una mina deja quieto 8 segundos, y gana quien despeje primero o quien lleve más al acabarse el tiempo.

## Batalla naval

De 2 a 3 jugadores. Cada uno esconde cinco barcos (de 5, 4, 3, 3 y 2 celdas) en un mar de 10×10.

- Entre dos, quien acierta dispara otra vez, y gana quien hunde primero toda la flota rival.
- Entre tres, cada disparo cae en la misma celda del mar de los dos rivales. Es un disparo por turno, aunque acierte: con dos mares a la vez se acierta tanto que quien empieza tendría ventaja. Gana el último que quede a flote.

## Triqui

De 2 a 3 jugadores. Gana quien ponga tres marcas en línea. Entre dos se juega en 3×3 y entre tres, en 5×5 con X, O y triángulo. El tercero tiene algo de desventaja, así que en cada revancha cambia quién empieza.

## Súper Triqui

Para 2. Nueve tableritos de triqui dentro de uno grande: quien gana un tablerito pone su marca en el grande, y gana quien alinee tres.

- La casilla donde juegas decide el tablerito de tu rival. Si ese ya está cerrado, juega donde quiera. Al crear la partida se puede elegir jugar siempre en cualquier tablerito.
- Un tablerito empatado no es de nadie. Si se cierran todos y nadie alineó tres, es empate.

## Publicar en GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → rama `main`, carpeta `/ (root)` → Save. No hay nada que compilar.

## Cómo funciona el modo en línea

Los navegadores se comunican por tres servidores [MQTT](https://mqtt.org) públicos y gratuitos (EMQX, HiveMQ y Mosquitto), usados a la vez por si uno falla. No hay servidor propio ni cuentas.

- Los mensajes van cifrados con una clave que sale del código de sala. Quien tenga el código puede leerlos.
- Todos deben tener la partida abierta. Si la conexión se cae o alguien recarga, la partida se recupera sola; si alguien cierra la pestaña, hay que crear otra sala entre todos.
- Son servicios públicos sin garantía de disponibilidad, y algunas redes de empresa pueden bloquearlos.
- En Picas y Fijas y en Batalla naval, el número o la flota no se envían hasta el final. Al empezar se comparte su hash, y al terminar se comprueba que nadie lo cambió ni dio respuestas falsas.

- En línea se sortea quién empieza, y en cada revancha empieza el siguiente. En Dominó sale el doble más alto.
- En Dibuja y adivina, Ahorcado, Sopa de letras, Guayabita, Dominó, Teléfono Roto, Aros en el agua, Pinball, Tangram, Culebrita y Buscaminas dirige el dispositivo de quien crea la sala, así que esa persona no puede cerrar la partida. Cada fase tiene un límite de tiempo: si otro se va, la partida sigue. Las palabras secretas y las fichas de los demás no se muestran en pantalla, pero llegan a los dispositivos; alguien con conocimientos técnicos podría verlas.

Para usar otros servidores, define `window.SERVIDORES_SALA` con sus direcciones `wss://` antes de abrir una sala.

## Archivos

- `index.html`, `portada.css`: portada con los juegos
- `comun/`: estilos, menú, códigos de sala, asientos de los jugadores, protocolos en línea, conexión y MQTT.js 5.18.1 (licencia MIT)
- Una carpeta por juego:
  - `juego.js`: reglas y estrategia de la máquina
  - `sala.js`: lo propio del juego en línea
  - `app.js`: interfaz (en Batalla naval, los barcos están en `figuras.js`)
- `pruebas/`: `node --test pruebas/*.test.js`

## Repertorio de palabras

`comun/palabras.js` tiene más de 2.500 palabras en 20 temas, elegidas para jugar y con palabras de Colombia. Lo usan Ahorcado, Sopa de letras, Dibuja y adivina y Stop. Cada dispositivo recuerda las últimas que salieron y las deja para después. Para agregar palabras, escríbelas en la lista de su tema, en minúsculas y separadas por comas.

## Agregar un juego

1. Crea su carpeta con la misma estructura. En `index.html` van `<form id="config">` con `#opciones`, `#continuar` y `#empezar`, y los elementos vacíos `#invitacion` y `#conexion`. `Menu.montar({ cantidades, modos })` genera el resto.
2. Para jugar en línea, parte de `comun/sala-turnos.js` si todo está a la vista de `comun/sala-secretos.js` si cada jugador esconde algo, o de `comun/sala-anfitrion.js` y `comun/app-mesa.js` si todos actúan a la vez. Un protocolo propio, como el de Stop, usa `comun/asientos.js` y debe enviar el estado público completo en cada mensaje, para que perder uno no dañe la partida.
3. Agrega su tarjeta en la portada.
