# Juegos de cuaderno

Juegos de papel y lápiz para dos personas. Cada uno se puede jugar en línea (con un enlace de invitación), contra la máquina en tres niveles o entre dos en el mismo equipo.

## Picas y Fijas

Adivina el número de cuatro dígitos diferentes de tu oponente antes de que descubra el tuyo.

- **Fija**: el dígito está en el número y en la posición correcta.
- **Pica**: el dígito está en el número, pero en otra posición.

Ejemplo: si el secreto es `5281` y pruebas `5831`, obtienes 2 fijas (5 y 1) y 1 pica (8). Ambos juegan la misma cantidad de turnos: si los dos aciertan en la misma ronda, es empate. El número puede empezar por 0.

## Cuadritos

También conocido como Timbiriche o *Dots and Boxes*. Por turnos, cada jugador dibuja una línea de la cuadrícula. Quien pone la última línea de un cuadrito se lo queda y juega otra vez. El borde de la hoja ya cuenta como línea: en una esquina bastan dos y contra una pared, tres. Gana quien tenga más cuadritos al llenar la hoja (5×5, 7×7 o 10×10).

## Publicar en GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → rama `main`, carpeta `/ (root)` → Save. No hay nada que compilar.

## Cómo funciona el modo en línea

Los navegadores se conectan entre sí por WebRTC con [PeerJS](https://peerjs.com). El servidor público de PeerJS solo los presenta; no hay servidor propio ni cuentas.

- Ambos deben tener la página abierta. Si la conexión se cae o alguien recarga, la partida se recupera sola; si alguien cierra la pestaña, hay que crear otra sala.
- Algunas redes restrictivas (empresas, ciertos datos móviles) pueden impedir la conexión.
- En una conexión directa, cada navegador puede conocer la dirección IP del otro.
- En Picas y Fijas el número secreto no se envía hasta el final. Al empezar se comparte su hash, y al terminar se comprueba que nadie lo cambió ni dio pistas falsas.

Para usar tu propio servidor PeerJS, define `window.PICAS_PEER` con sus opciones antes de cargar `conexion.js`.

## Archivos

- `index.html`, `portada.css`: portada con los juegos
- `comun/`: estilos, menú, códigos de sala, conexión y PeerJS 1.5.5 (licencia MIT)
- `picas-y-fijas/`, `cuadritos/`: un juego por carpeta
  - `juego.js`: reglas y estrategia de la máquina
  - `sala.js`: protocolo en línea
  - `app.js`: interfaz
- `pruebas/`: `node --test pruebas/*.test.js`

## Agregar un juego

1. Crea su carpeta con la misma estructura. `index.html` debe conservar los `id` del formulario, la invitación y la conexión que usa `comun/menu.js`.
2. `sala.js` debe enviar el estado público completo en cada mensaje, para que perder uno no dañe la partida.
3. Agrega su tarjeta en la portada.
