// Física del juguete de aros: un tanque con agua, aros que se hunden despacio, tres
// palitos y dos chorros. No toca la página. Las medidas son de un tanque de 300 × 380
// con el origen arriba a la izquierda, y los tiempos van en segundos.
const Agua = (() => {
  const ANCHO = 300, ALTO = 380, FONDO = 352, AROS = 8;
  const RADIO = 21;    // medio ancho de un aro visto de lado
  const HUECO = 14;    // cuánto puede estar corrido el centro para entrar en el palito
  const GRUESO = 9;    // lo que ocupa cada aro encholado
  const JUEGO = 8;     // cuánto se corre a los lados un aro encholado
  const PALITOS = [{ x: 90, punta: 225 }, { x: 150, punta: 190 }, { x: 210, punta: 225 }];
  const CHORROS = [45, 255];
  const PESO = 130, ARRASTRE = 2.5; // hundirse solo va a 52 por segundo
  const PASO = 1 / 60;

  function crear(azar = Math.random) {
    const t = { tiempo: 0, resto: 0, fuerza: [0, 0], encholados: 0, aros: [], burbujas: [] };
    for (let i = 0; i < AROS; i++) t.aros.push({ x: [30, 58, 242, 270][i % 4] + azar() * 8 - 4, y: FONDO - 6 - Math.floor(i / 4) * 14, vx: 0, vy: 0, giro: 0, fase: azar() * 6, palito: -1, puesto: 0 });
    return t;
  }

  // Botonazo: lado 0 o 1. Varios seguidos suman, hasta un tope.
  function pulsar(t, lado, azar = Math.random) {
    t.fuerza[lado] = Math.min(1.7, t.fuerza[lado] + 0.85 + azar() * 0.3);
    for (let i = 0; i < 7; i++) t.burbujas.push({ x: CHORROS[lado] + azar() * 24 - 12, y: FONDO - azar() * 12, r: 1.5 + azar() * 3.5 });
  }

  // Velocidad del agua en un punto.
  function corriente(t, x, y) {
    const h = FONDO - y;
    let ux = 0, uy = 0;
    t.fuerza.forEach((s, lado) => {
      if (s < 0.01) return;
      const hacia = lado ? -1 : 1, base = CHORROS[lado];
      // El chorro sube abriéndose y curvándose hacia el centro.
      const g = Math.exp(-(((x - base - hacia * 0.24 * h) / (26 + 0.28 * h)) ** 2));
      uy -= s * 400 * g * Math.max(0, 1 - h / 390);
      ux += hacia * s * 120 * g * (0.25 + h / 320);
      // Cerca del fondo empuja más a lo ancho, para levantar los aros que caen entre los palitos.
      uy -= s * 230 * Math.exp(-h / 110) * Math.exp(-(((x - base) / 115) ** 2));
    });
    return [ux, uy];
  }

  function mover(t, a) {
    if (a.palito >= 0) {
      // Encholado: el chorro lo levanta, lo ladea y lo corre un poco, pero no lo saca.
      const p = PALITOS[a.palito], [ux, uy] = corriente(t, p.x, a.y), signo = Math.sign(ux) || 1;
      a.vy += (ARRASTRE * (uy - a.vy) + PESO) * PASO;
      a.y += a.vy * PASO;
      a.x += (p.x + Math.max(-JUEGO, Math.min(JUEGO, ux * 0.12)) - a.x) * 0.12;
      const sacude = Math.min(1, Math.hypot(ux, uy) / 160);
      a.giro += (sacude * (0.22 * signo + 0.16 * Math.sin(t.tiempo * 11 + a.fase)) - a.giro) * 0.15;
      return;
    }
    const [ux, uy] = corriente(t, a.x, a.y), antes = a.y;
    a.vx += (ARRASTRE * (ux + 7 * Math.sin(t.tiempo * 1.3 + a.fase) - a.vx)) * PASO;
    a.vy += (ARRASTRE * (uy - a.vy) + PESO) * PASO;
    a.x += a.vx * PASO;
    a.y += a.vy * PASO;
    a.giro += (Math.max(-0.7, Math.min(0.7, a.vx * 0.008 + 0.12 * Math.sin(t.tiempo * 2 + a.fase))) - a.giro) * 0.08;

    PALITOS.forEach((p, i) => {
      const dx = a.x - p.x, lado = Math.sign(dx) || 1;
      if (a.palito >= 0 || Math.abs(dx) >= RADIO || a.y < p.punta) return;
      if (antes < p.punta && Math.abs(dx) <= HUECO) {
        a.palito = i;
        a.puesto = t.aros.filter(o => o !== a && o.palito === i).length;
        t.encholados++;
      } else if (antes < p.punta) { // pega en la punta y rebota hacia afuera
        a.y = p.punta;
        a.vy = -25;
        a.vx = lado * 45;
      } else {
        a.x = p.x + lado * RADIO;
        a.vx = Math.abs(a.vx) * 0.3 * lado;
      }
    });
    if (a.x < RADIO || a.x > ANCHO - RADIO) { a.x = Math.max(RADIO, Math.min(ANCHO - RADIO, a.x)); a.vx *= -0.4; }
    if (a.y < 14) { a.y = 14; a.vy = Math.abs(a.vy) * 0.3; }
    if (a.y > FONDO - 6) { a.y = FONDO - 6; a.vy = 0; a.vx *= 0.9; }
  }
  // Los encholados de cada palito siguen en su orden, sin atravesarse ni llegar a la punta.
  function apilar(t) {
    PALITOS.forEach((p, i) => {
      const pila = t.aros.filter(a => a.palito === i).sort((a, b) => a.puesto - b.puesto);
      let piso = FONDO - 5;
      pila.forEach((a, k) => {
        if (a.y < p.punta + 14 + (pila.length - 1 - k) * GRUESO) a.vy = Math.max(a.vy, 30);
        if (a.y > piso) { a.y = piso; a.vy = Math.min(a.vy, 0); }
        piso = a.y - GRUESO;
      });
    });
  }
  function separar(t) {
    const libres = t.aros.filter(a => a.palito < 0);
    libres.forEach((a, i) => libres.slice(i + 1).forEach(b => {
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > 30 || Math.abs(dy) > 9) return;
      const s = (Math.sign(dy) || 1) * 0.6, e = (Math.sign(dx) || 1) * 0.25;
      a.y -= s; b.y += s; a.x -= e; b.x += e;
    }));
  }

  // Avanza `dt` segundos en pasos iguales. Devuelve cuántos aros se encholaron.
  function avanzar(t, dt) {
    const antes = t.encholados;
    t.resto = Math.min(0.1, t.resto + dt); // tras una pausa no intenta recuperar el tiempo
    while (t.resto >= PASO) {
      t.resto -= PASO;
      t.tiempo += PASO;
      t.fuerza = t.fuerza.map(s => s * Math.exp(-2.4 * PASO));
      t.aros.forEach(a => mover(t, a));
      apilar(t);
      separar(t);
      t.burbujas = t.burbujas.filter(b => {
        const [ux, uy] = corriente(t, b.x, b.y);
        b.x += ux * PASO;
        b.y += (uy - 60) * PASO;
        return b.y > 12;
      });
    }
    return t.encholados - antes;
  }

  return { ANCHO, ALTO, FONDO, AROS, RADIO, GRUESO, PALITOS, CHORROS, crear, pulsar, avanzar };
})();
if (typeof module !== 'undefined') module.exports = Agua;
