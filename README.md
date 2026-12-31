# Juegos de cuaderno

Juegos de papel y lápiz. Se juegan en línea con un enlace de invitación, contra la máquina en tres niveles o entre varios en el mismo equipo. Stop es solo en línea.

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
- Una palabra única vale 100 puntos y una repetida, 50.
- Quien crea la sala elige categorías, cantidad de letras y tiempo, y puede seguir sin alguien que perdió la conexión.

## Batalla naval

Para 2. Cada uno esconde cinco barcos (de 5, 4, 3, 3 y 2 celdas) en un mar de 10×10. Quien acierta dispara otra vez, y gana quien hunde primero toda la flota rival.

## Triqui

Para 2. Gana quien ponga tres marcas en línea.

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

Para usar otros servidores, define `window.SERVIDORES_SALA` con sus direcciones `wss://` antes de abrir una sala.

## Archivos

- `index.html`, `portada.css`: portada con los juegos
- `comun/`: estilos, menú, códigos de sala, asientos de los jugadores, protocolos en línea, conexión y MQTT.js 5.18.1 (licencia MIT)
- Una carpeta por juego:
  - `juego.js`: reglas y estrategia de la máquina
  - `sala.js`: lo propio del juego en línea
  - `app.js`: interfaz (en Batalla naval, los barcos están en `figuras.js`)
- `pruebas/`: `node --test pruebas/*.test.js`

## Agregar un juego

1. Crea su carpeta con la misma estructura. En `index.html` van `<form id="config">` con `#opciones`, `#continuar` y `#empezar`, y los elementos vacíos `#invitacion` y `#conexion`. `Menu.montar({ cantidades, modos })` genera el resto.
2. Para jugar en línea, parte de `comun/sala-turnos.js` si todo está a la vista o de `comun/sala-secretos.js` si cada jugador esconde algo. Un protocolo propio, como el de Stop, usa `comun/asientos.js` y debe enviar el estado público completo en cada mensaje, para que perder uno no dañe la partida.
3. Agrega su tarjeta en la portada.
