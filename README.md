# Picas y Fijas

Adivina el número de cuatro dígitos diferentes de tu oponente antes de que descubra el tuyo.

- **Fija**: el dígito está en el número y en la posición correcta.
- **Pica**: el dígito está en el número, pero en otra posición.

Ejemplo: si el secreto es `5281` y pruebas `5831`, obtienes 2 fijas (5 y 1) y 1 pica (8).

## Jugar

- **En línea**: crea una sala y envía el enlace a tu oponente.
- **Contra la máquina**: fácil, normal o difícil.
- **Dos personas** en el mismo dispositivo.

Ambos juegan la misma cantidad de turnos: si los dos aciertan en la misma ronda, es empate. El número puede empezar por 0.

## Publicar en GitHub Pages

En el repositorio: Settings → Pages → Source: *Deploy from a branch* → rama `main`, carpeta `/ (root)` → Save. No hay nada que compilar.

## Cómo funciona el modo en línea

Los navegadores se conectan entre sí por WebRTC con [PeerJS](https://peerjs.com). El servidor público de PeerJS solo los presenta; no hay servidor propio ni cuentas.

- Ambos deben tener la página abierta. Si la conexión se cae o alguien recarga, la partida se recupera sola; si alguien cierra la pestaña, hay que crear otra sala.
- Algunas redes restrictivas (empresas, ciertos datos móviles) pueden impedir la conexión.
- En una conexión directa, cada navegador puede conocer la dirección IP del otro.
- El número secreto no se envía hasta el final. Al empezar se comparte su hash, y al terminar se comprueba que nadie lo cambió ni dio pistas falsas.

Para usar tu propio servidor PeerJS, define `window.PICAS_PEER` con sus opciones antes de cargar `conexion.js`.

## Archivos

- `juego.js`: reglas y estrategia de la máquina
- `sala.js`: protocolo del modo en línea
- `conexion.js`: conexión entre navegadores
- `libs/`: PeerJS 1.5.5 (licencia MIT)
- `app.js`, `index.html`, `estilos.css`: interfaz
- `pruebas/`: pruebas de las reglas (`node --test pruebas/*.test.js`)
