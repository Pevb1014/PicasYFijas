// Hoja de dibujo. Los puntos van de 0 a 800 × 0 a 600 y se guardan como texto,
// con dos caracteres por coordenada, para que un dibujo ocupe poco al enviarlo.
const Lienzo = (() => {
  const ANCHO = 800, ALTO = 600;
  const CIFRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  // El último es el borrador.
  const COLORES = [['Negro', '#1c2148'], ['Rojo', '#d8232f'], ['Azul', '#1b63c9'], ['Verde', '#1f8a43'], ['Amarillo', '#ffcb2e'], ['Naranja', '#f27a1a'],
    ['Morado', '#7a35c9'], ['Rosado', '#f58ab8'], ['Café', '#7d4a24'], ['Gris', '#8b92a3'], ['Borrador', '#ffffff']];
  const GROSORES = [['Fino', 5], ['Medio', 13], ['Grueso', 34]];

  const cifrar = v => CIFRAS[v >> 6] + CIFRAS[v & 63];
  const codificar = (x, y) => cifrar(x) + cifrar(y);
  const leer = (t, i) => CIFRAS.indexOf(t[i]) * 64 + CIFRAS.indexOf(t[i + 1]);

  function pintar(lienzo, trazos) {
    const g = lienzo.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, ANCHO, ALTO);
    g.lineCap = g.lineJoin = 'round';
    for (const { c, g: grosor, p } of trazos) {
      g.strokeStyle = COLORES[c][1];
      g.lineWidth = GROSORES[grosor][1];
      g.beginPath();
      g.moveTo(leer(p, 0), leer(p, 2));
      if (p.length === 4) g.lineTo(leer(p, 0) + 0.1, leer(p, 2)); // un punto solo
      for (let i = 4; i < p.length; i += 4) g.lineTo(leer(p, i), leer(p, i + 2));
      g.stroke();
    }
  }
  // Coordenadas del dibujo donde está el dedo.
  function punto(lienzo, e) {
    const r = lienzo.getBoundingClientRect(), dentro = (v, m) => Math.round(Math.min(m, Math.max(0, v * m)));
    return [dentro((e.clientX - r.left) / r.width, ANCHO), dentro((e.clientY - r.top) / r.height, ALTO)];
  }
  return { COLORES, GROSORES, codificar, pintar, punto };
})();
