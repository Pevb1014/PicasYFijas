// Física y puntos de la mesa de pinball. No toca la página.
// La mesa mide 320 × 560, con el origen arriba a la izquierda; los tiempos van en segundos.
const Pinball = (() => {
  const ANCHO = 320, ALTO = 560, RADIO = 7, GRAVEDAD = 430, PASO = 1 / 600, VELOZ = 1100;
  const REPOSO = 0.5, ARRIBA = -0.5, GIRO = 17; // ángulos y velocidad de las paletas, en radianes
  const LARGO = 51, GRUESO = 6;
  const PALETAS = [{ x: 88, y: 484, lado: 1 }, { x: 208, y: 484, lado: -1 }];
  const PLANETAS = [{ x: 98, y: 172, r: 19 }, { x: 194, y: 172, r: 19 }, { x: 146, y: 236, r: 21 }];
  const LUCES = [{ x: 104, y: 92 }, { x: 146, y: 82 }, { x: 188, y: 92 }];
  const BLANCOS = [276, 306, 336].flatMap(y => [{ x: 16, y, lado: 0 }, { x: 280, y, lado: 1 }]);
  const SALIDA = { x: 296, y: 510 }, SALVA = 12;

  const espejo = l => l.map(([x, y]) => [296 - x, y]);
  const GUIA = [[30, 404], [30, 432], [84, 474]], REBOTE = [[54, 384], [54, 426], [86, 451]];
  const arco = Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 + i / 24); return [160 + 148 * Math.cos(a), 138 + 126 * Math.sin(a)]; });
  // Paredes: [x1, y1, x2, y2, rebote]
  const PAREDES = [];
  const pared = (puntos, rebote = 0.45) => puntos.slice(1).forEach((b, i) => PAREDES.push([...puntos[i], ...b, rebote]));
  pared([[12, 600], [12, 138]]);
  pared(arco, 0.3);
  pared([[308, 138], [308, 600]]);
  pared([[284, 600], [284, 176]]);           // carril de lanzamiento
  for (const l of [GUIA, espejo(GUIA)]) pared(l);
  for (const l of [REBOTE, espejo(REBOTE)]) pared(l);
  for (const l of [REBOTE, espejo(REBOTE)]) PAREDES.push([...l[2], ...l[0], 'patea']);
  const PUERTA = [284, 176, 308, 152, 0.4];  // deja salir la bola del carril, pero no volver

  function crear() {
    const t = { tiempo: 0, resto: 0, puntos: 0, multiplica: 1, bola: null, luces: [false, false, false], blancos: BLANCOS.map(() => false),
      paletas: PALETAS.map(() => ({ angulo: REPOSO, giro: 0, oprimida: false })), brillo: {}, avisos: [], hasta: 0, quieta: 0, sobre: -1 };
    poner(t);
    return t;
  }
  function poner(t) {
    Object.assign(t, { bola: { ...SALIDA, vx: 0, vy: 0 }, enCarril: true, fuera: false, lanzada: false, quieta: 0, hasta: 0 });
  }
  function lanzar(t, fuerza) {
    if (!t.bola || !t.enCarril || t.bola.y < SALIDA.y - 3) return false;
    t.bola.vy = -(690 + 260 * Math.max(0, Math.min(1, fuerza)));
    t.lanzada = true;
    return true;
  }
  const oprimir = (t, lado, si) => { t.paletas[lado].oprimida = si; };

  function sumar(t, puntos, x, y, texto) {
    t.puntos += puntos * t.multiplica;
    t.avisos.push({ x, y, texto: texto || String(puntos * t.multiplica), nace: t.tiempo });
  }
  const brillar = (t, que) => { t.brillo[que] = t.tiempo; };

  // Punto de un segmento más cercano a la bola.
  function cercano(x1, y1, x2, y2, b) {
    const dx = x2 - x1, dy = y2 - y1, k = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy)));
    return [x1 + k * dx, y1 + k * dy];
  }
  // Rebota contra un punto que está a menos de `radio`. (ux, uy) es la velocidad de lo que golpea.
  // Devuelve con qué fuerza chocó, o 0.
  function chocar(b, px, py, radio, rebote, ux = 0, uy = 0) {
    const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= radio || !d) return 0;
    const nx = dx / d, ny = dy / d, v = (b.vx - ux) * nx + (b.vy - uy) * ny;
    b.x = px + nx * radio;
    b.y = py + ny * radio;
    if (v >= 0) return 0;
    b.vx -= (1 + rebote) * v * nx;
    b.vy -= (1 + rebote) * v * ny;
    return -v;
  }
  const empujar = (b, px, py, fuerza) => {
    const d = Math.hypot(b.x - px, b.y - py) || 1;
    b.vx += (b.x - px) / d * fuerza;
    b.vy += (b.y - py) / d * fuerza;
  };
  const punta = (i, angulo) => [PALETAS[i].x + PALETAS[i].lado * LARGO * Math.cos(angulo), PALETAS[i].y + LARGO * Math.sin(angulo)];

  function paso(t, azar) {
    t.tiempo += PASO;
    t.paletas.forEach(p => {
      const antes = p.angulo, meta = p.oprimida ? ARRIBA : REPOSO;
      p.angulo += Math.sign(meta - antes) * Math.min(Math.abs(meta - antes), GIRO * PASO);
      p.giro = (p.angulo - antes) / PASO;
    });
    const b = t.bola;
    if (!b) return;
    b.vy += GRAVEDAD * PASO;
    const v = Math.hypot(b.vx, b.vy);
    if (v > VELOZ) { b.vx *= VELOZ / v; b.vy *= VELOZ / v; }
    b.x += b.vx * PASO;
    b.y += b.vy * PASO;

    if (t.enCarril) {
      if (b.x < 284 - RADIO) { // salió al campo
        t.enCarril = false;
        t.hasta = t.hasta || t.tiempo + SALVA;
      } else if (b.y > SALIDA.y) { b.y = SALIDA.y; b.vy = 0; b.vx = 0; }
    }
    for (const [x1, y1, x2, y2, rebote] of t.enCarril ? PAREDES : [...PAREDES, PUERTA]) {
      const [px, py] = cercano(x1, y1, x2, y2, b);
      if (Math.abs(b.x - px) > RADIO || Math.abs(b.y - py) > RADIO) continue;
      const golpe = chocar(b, px, py, RADIO, rebote === 'patea' ? 0.5 : rebote);
      if (rebote === 'patea' && golpe > 40) {
        // Empuja en perpendicular a la goma.
        const l = Math.hypot(x2 - x1, y2 - y1), hacia = x1 < 148 ? 1 : -1;
        b.vx += hacia * Math.abs(y2 - y1) / l * 260;
        b.vy -= Math.abs(x2 - x1) / l * 260;
        sumar(t, 10, px, py);
        brillar(t, `goma${hacia}`);
      }
    }
    PLANETAS.forEach((p, i) => {
      if (Math.hypot(b.x - p.x, b.y - p.y) >= p.r + RADIO) return;
      chocar(b, p.x, p.y, p.r + RADIO, 0.6);
      empujar(b, p.x, p.y, 230);
      sumar(t, 100, p.x, p.y - p.r);
      brillar(t, `planeta${i}`);
    });
    BLANCOS.forEach(({ x, y, lado }, i) => {
      const [px, py] = cercano(x, y - 11, x, y + 11, b);
      if (chocar(b, px, py, RADIO + 3, 0.5) < 25 || t.blancos[i]) return;
      t.blancos[i] = true;
      sumar(t, 250, x + (lado ? -14 : 14), y);
      brillar(t, `blanco${i}`);
      const suyos = BLANCOS.flatMap((o, k) => o.lado === lado ? [k] : []);
      if (!suyos.every(k => t.blancos[k])) return;
      suyos.forEach(k => { t.blancos[k] = false; });
      sumar(t, 2500, 148, 300, '¡Fila completa!');
      t.hasta = t.tiempo + SALVA; // de premio, otra vez salvavidas
    });
    const sobre = LUCES.findIndex(({ x, y }) => Math.hypot(b.x - x, b.y - y) <= 12);
    if (sobre !== t.sobre) { // solo cuenta al entrar
      t.sobre = sobre;
      if (sobre >= 0 && !t.luces[sobre]) {
        t.luces[sobre] = true;
        sumar(t, 50, LUCES[sobre].x, LUCES[sobre].y);
        if (t.luces.every(Boolean)) {
          t.luces = [false, false, false];
          if (t.multiplica < 5) t.multiplica++;
          sumar(t, 500, 148, 120, `¡Todo vale por ${t.multiplica}!`);
        }
      }
    }
    t.paletas.forEach((p, i) => {
      const { x, y, lado } = PALETAS[i], [px, py] = cercano(x, y, ...punta(i, p.angulo), b);
      // Velocidad de la paleta en el punto que toca.
      chocar(b, px, py, RADIO + GRUESO, 0.25, -p.giro * (py - y) * lado, p.giro * (px - x) * lado);
    });

    // Si se queda trabada, un empujón.
    t.quieta = !t.enCarril && Math.hypot(b.vx, b.vy) < 12 && !t.paletas.some(p => p.oprimida) ? t.quieta + PASO : 0;
    if (t.quieta > 2) { b.vx += azar() * 160 - 80; b.vy -= 160; t.quieta = 0; }
    if (b.y > ALTO + 20 || !Number.isFinite(b.x + b.y)) {
      if (t.tiempo < t.hasta) {
        const { hasta } = t;
        poner(t);
        t.avisos.push({ x: 148, y: 400, texto: '¡Salvada! Lanza otra vez', nace: t.tiempo });
        t.hasta = hasta > t.tiempo ? 0.001 : 0; // solo salva una vez por lanzamiento
      } else t.bola = null;
    }
  }

  // Avanza `dt` segundos. Devuelve si la bola se perdió en este avance.
  function avanzar(t, dt, azar = Math.random) {
    const habia = Boolean(t.bola);
    t.resto = Math.min(0.05, t.resto + dt); // tras una pausa no recupera el tiempo de golpe
    for (; t.resto >= PASO; t.resto -= PASO) paso(t, azar);
    t.avisos = t.avisos.filter(a => t.tiempo - a.nace < 1.1);
    return habia && !t.bola;
  }
  const salvavidas = t => Boolean(t.bola) && t.hasta > t.tiempo;

  return { ANCHO, ALTO, RADIO, GRUESO, PALETAS, PLANETAS, LUCES, BLANCOS, GUIA, REBOTE, SALIDA, espejo, arco, punta, crear, poner, lanzar, oprimir, avanzar, salvavidas };
})();
if (typeof module !== 'undefined') module.exports = Pinball;
