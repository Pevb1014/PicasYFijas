const test = require('node:test');
const assert = require('node:assert');
const G = require('../tangram/geometria.js');
const Figuras = require('../tangram/figuras.js');
const Juego = require('../tangram/juego.js');

// Aquí empieza siempre el primer asiento; el sorteo se prueba en quien-empieza.test.js.
require('../comun/asientos.js').sortear = () => 0;

const casi = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} no es ${b}`);
const figura = nombre => Figuras.find(f => f.nombre === nombre);
const p = (x, y, r = 0, e = false) => ({ x, y, r, e });
const areaDe = lazos => lazos.reduce((s, l) => s + G.area(l), 0);

test('las siete piezas suman 8 y conservan su área al girar y reflejar', () => {
  casi(G.PIEZAS.reduce((s, _, i) => s + Math.abs(G.area(G.vertices(i, p(0, 0)))), 0), G.AREA);
  G.PIEZAS.forEach((_, i) => { for (let r = 0; r < 8; r++) for (const e of [false, true]) casi(Math.abs(G.area(G.vertices(i, p(3, 2, r, e)))), Math.abs(G.area(G.vertices(i, p(0, 0))))); });
});

test('rotaciones: ocho giros vuelven al inicio y dos hacen 90°', () => {
  G.PIEZAS.forEach((_, i) => {
    const a = G.vertices(i, p(1, 1)), b = G.vertices(i, p(1, 1, 8)), c = G.vertices(i, p(0, 0, 2)), d = G.vertices(i, p(0, 0));
    a.forEach((v, k) => { casi(v[0], b[k][0]); casi(v[1], b[k][1]); casi(c[k][0], -d[k][1]); casi(c[k][1], d[k][0]); });
  });
});

test('solo el paralelogramo cambia de forma al reflejarlo', () => {
  const mismo = (i, e) => [0, 1, 2, 3, 4, 5, 6, 7].some(r => Math.abs(G.comun(G.vertices(i, p(0, 0)), G.vertices(i, p(0, 0, r, e))) - Math.abs(G.area(G.vertices(i, p(0, 0))))) < 1e-6);
  G.PIEZAS.forEach((t, i) => { if (t === 'paralelogramo') assert.ok(!mismo(i, true)); });
  // En los triángulos el centro queda sobre el eje de simetría, así que un giro iguala el reflejo.
  G.PIEZAS.forEach((t, i) => { if (t !== 'paralelogramo') assert.ok(mismo(i, true), t); });
});

test('superposición: exacta al encimar y nula al tocarse', () => {
  casi(G.comun(G.vertices(5, p(0, 0)), G.vertices(5, p(0.5, 0))), 0.5);
  casi(G.comun(G.vertices(5, p(0, 0)), G.vertices(5, p(1, 0))), 0);
  casi(G.comun(G.vertices(5, p(0, 0)), G.vertices(5, p(0, 0, 1))), 2 * Math.SQRT2 - 2);
  casi(G.comun(G.vertices(0, p(0, 0)), G.vertices(3, p(0, 0))), 0.5);
});

test('hay al menos 20 figuras distintas, y cada una calza sin huecos ni superposiciones', () => {
  assert.ok(Figuras.length >= 20);
  assert.equal(new Set(Figuras.map(f => f.nombre)).size, Figuras.length);
  assert.equal(new Set(Figuras.map(f => G.contorno(f.piezas).flat().map(n => n.map(x => x.toFixed(2))).sort().join(' '))).size, Figuras.length);
  for (const f of Figuras) {
    const piezas = Juego.enTablero(f.piezas), silueta = G.contorno(piezas);
    casi(G.solape(G.todas(piezas)), 0, 0.001);
    casi(areaDe(silueta), G.AREA, 0.01);
    assert.equal(Juego.problema(piezas), '', f.nombre);
    assert.ok(G.completa(piezas, silueta), f.nombre);
  }
  Figuras.forEach((f, i) => assert.ok(!i || f.nivel >= Figuras[i - 1].nivel));
});

test('acepta otras soluciones y rechaza las que dejan huecos', () => {
  const cuadrado = Juego.enTablero(figura('Cuadrado').piezas), silueta = G.contorno(cuadrado);
  assert.equal(silueta[0].length, 4);
  // El cuadrado girado 90° y visto en espejo son soluciones con todas las piezas en otro lugar.
  const [cx, cy] = [4.75, 3.7];
  const girada = cuadrado.map(q => p(cx - (q.y - cy), cy + q.x - cx, q.r + 2, q.e));
  const espejo = cuadrado.map(q => p(2 * cx - q.x, q.y, -q.r, !q.e));
  for (const otra of [girada, espejo]) {
    assert.ok(otra.some((q, i) => Math.hypot(q.x - cuadrado[i].x, q.y - cuadrado[i].y) > 0.5));
    assert.ok(G.completa(otra, silueta));
  }
  // Las piezas iguales son intercambiables.
  const cambiadas = [cuadrado[1], cuadrado[0], cuadrado[2], cuadrado[4], cuadrado[3], ...cuadrado.slice(5)];
  assert.ok(G.completa(cambiadas, silueta));
  // Corrida un poco sirve y dice cuánto falta; lejos o con una pieza fuera, no.
  const d = G.completa(cuadrado.map(q => ({ ...q, x: q.x + 0.3 })), silueta);
  casi(d[0], -0.3); casi(d[1], 0);
  assert.equal(G.completa(cuadrado.map(q => ({ ...q, x: q.x + 2 })), silueta), null);
  for (let i = 0; i < 7; i++) assert.equal(G.completa(cuadrado.map((q, k) => k === i ? { ...q, x: q.x + 0.5 } : q), silueta), null, `pieza ${i}`);
  assert.equal(G.completa(Juego.enTablero(figura('Triángulo').piezas), silueta), null);
});

test('la silueta no muestra las divisiones y respeta los huecos', () => {
  assert.equal(G.contorno(figura('Triángulo').piezas)[0].length, 3);
  // Una silueta con un hueco: cuenta solo lo que está dentro de ella.
  const fuera = [[0, 0], [3, 0], [3, 3], [0, 3]], hueco = [[1, 1], [1, 2], [2, 2], [2, 1]];
  casi(G.comunSilueta(G.vertices(5, p(1.5, 1.5)), [fuera, hueco]), 0);
  casi(G.comunSilueta(G.vertices(5, p(1, 1.5)), [fuera, hueco]), 0.5);
  casi(G.comunSilueta(G.vertices(5, p(0.5, 0.5)), [fuera, hueco]), 1);
});

test('figuras inventadas: detecta encimadas, sueltas y muy grandes', () => {
  const gato = figura('Gato').piezas;
  assert.equal(Juego.problema(gato), '');
  assert.equal(Juego.problema(gato.map((q, i) => i === 5 ? { ...gato[0] } : q)), 'encima');
  assert.equal(Juego.problema(gato.map((q, i) => i === 6 ? { ...q, x: q.x + 1 } : q)), 'sueltas');
  const fila = G.PIEZAS.map((_, i) => p(0, 0));
  let x = 0;
  const larga = fila.map((q, i) => { const c = G.caja([G.vertices(i, q)]); const r = p(x - c.x, -c.y); x += c.ancho; return r; });
  assert.equal(Juego.problema(larga), 'grande');
});

test('imán: pega bordes y vértices, no encima ni actúa de lejos', () => {
  const lejos = [p(20, 0), p(24, 0), p(28, 0), p(32, 0), p(36, 0), p(0, 0), p(40, 0)];
  const con = q => lejos.map((l, i) => i === 3 ? q : l);
  // El triángulo pequeño, con su lado vertical a 0,1 del cuadrado y casi a la misma altura.
  const q = p(0.5 + 1 / 3 + 0.1, -0.5 + 1 / 3 + 0.05), d = G.iman(con(q), 3);
  casi(d[0], -0.1); casi(d[1], -0.05);
  assert.equal(G.iman(con(p(3, 3)), 3), null);
  for (let k = 0; k < 200; k++) {
    const r = con(p(Math.sin(k) * 1.4, Math.cos(k * 1.7) * 1.4, k % 8)), m = G.iman(r, 3);
    if (!m) continue;
    assert.ok(Math.hypot(...m) < 0.6);
    r[3].x += m[0]; r[3].y += m[1];
    assert.ok(G.solape(G.todas(r)) <= 0.021);
  }
});

const crear = (opciones, modo, jugadores = 1, anterior = null) => Juego.crearMesa({ opciones, modo, jugadores, anterior }, 1000);
const armar = m => ({ t: 'armada', paso: m.paso, piezas: m.solucion });

test('clásico: valida, termina y sigue con la próxima figura', () => {
  const m = crear({ tipo: 'clasico', figura: 2 }, 'maquina');
  assert.equal(m.fase, 'armar');
  assert.equal(m.limite, 0);
  for (const a of [{ t: 'armada', paso: m.paso }, { t: 'armada', paso: m.paso, piezas: figura('Pez').piezas }, { ...armar(m), paso: 99 }, { t: 'saltar', paso: m.paso }]) assert.ok(!Juego.accion(m, 0, a, 2000));
  assert.ok(Juego.accion(m, 0, armar(m), 61000));
  assert.equal(m.fase, 'fin');
  assert.equal(m.tiempos[0], 60000);
  assert.equal(crear({ tipo: 'clasico', figura: 2 }, 'maquina', 1, m).nombre, Figuras[3].nombre);
});

test('contrarreloj: suma figuras, cobra las pistas y se acaba', () => {
  const m = crear({ tipo: 'reloj', minutos: 3 }, 'maquina');
  Juego.latir(m, 4000);
  assert.equal(m.limite, 184000);
  const primera = m.figura;
  assert.ok(Juego.accion(m, 0, armar(m), 5000));
  assert.notEqual(m.figura, primera);
  assert.equal(m.puntos[0], 1);
  assert.equal(m.limite, 184000);
  Juego.accion(m, 0, { t: 'pista', paso: m.paso }, 6000);
  assert.equal(m.limite, 169000);
  Juego.accion(m, 0, { t: 'saltar', paso: m.paso }, 6000);
  assert.equal(m.puntos[0], 1);
  assert.ok(Juego.latir(m, 169000));
  assert.equal(m.fase, 'fin');
});

test('duelo en línea: gana la ronda el primero y no se envía la solución', () => {
  const m = crear({ tipo: 'duelo', rondas: 1, nivel: 0 }, 'linea', 3);
  Juego.latir(m, 4000);
  assert.equal(Figuras[m.figura].nivel, 0);
  const v = Juego.visible(m);
  assert.ok(v.silueta && !v.solucion && !v.orden.length && v.figura === -1);
  const a = armar(m);
  assert.ok(Juego.accion(m, 2, a, 9000));
  assert.ok(!Juego.accion(m, 1, a, 9001));
  assert.deepEqual(m.puntos, [0, 0, 1]);
  assert.ok(Juego.visible(m).solucion);
  Juego.latir(m, m.limite);
  assert.equal(m.fase, 'fin');
  assert.deepEqual(m.ganadores, [2]);
});

test('duelo local: se turnan, se comparan tiempos y quien no termina no suma', () => {
  const m = crear({ tipo: 'duelo', rondas: 3, nivel: -1 }, 'local', 3);
  let t = 4000;
  Juego.latir(m, t);
  for (const [j, tarda] of [[0, 9000], [1, 5000], [2, 0]]) {
    assert.equal(m.fase, 'pase');
    assert.equal(m.turno, j);
    assert.ok(!Juego.accion(m, (j + 1) % 3, { t: 'listo', paso: m.paso }, t));
    Juego.accion(m, j, { t: 'listo', paso: m.paso }, t);
    if (tarda) Juego.accion(m, j, armar(m), t += tarda); else Juego.latir(m, t = m.limite);
  }
  assert.equal(m.fase, 'resultado');
  assert.deepEqual(m.tiempos, [9000, 5000, null]);
  assert.deepEqual(m.puntos, [0, 1, 0]);
  Juego.latir(m, m.limite);
  assert.equal(m.turno, 1); // empieza otro
});

test('creativo: genera la silueta, la esconde y reparte los puntos', () => {
  const m = crear({ tipo: 'creativo' }, 'linea', 3);
  Juego.latir(m, 4000);
  assert.equal(m.fase, 'crear');
  const suya = figura('Cisne').piezas.map(q => ({ ...q, x: q.x + 20 }));
  assert.ok(!Juego.accion(m, 1, { t: 'figura', paso: m.paso, piezas: suya }, 5000));
  assert.ok(!Juego.accion(m, 0, { t: 'figura', paso: m.paso, piezas: suya.map(q => ({ ...q, x: 0 })) }, 5000));
  assert.ok(Juego.accion(m, 0, { t: 'figura', paso: m.paso, piezas: suya, nombre: '  Mi cisne  ' }, 5000));
  const v = Juego.visible(m);
  casi(areaDe(v.silueta), G.AREA, 0.01);
  assert.ok(!v.solucion && !v.nombre);
  const a = armar(m);
  assert.ok(!Juego.accion(m, 0, a, 6000)); // quien la inventó no la arma
  Juego.accion(m, 2, a, 7000);
  assert.equal(m.fase, 'armar');
  assert.equal(m.limite, 97000);
  Juego.accion(m, 1, a, 8000);
  assert.deepEqual(m.puntos, [1, 2, 3]);
  assert.equal(Juego.visible(m).nombre, 'Mi cisne');
  // Si alguien no inventa nada, la partida sigue.
  Juego.latir(m, m.limite);
  assert.equal(m.autor, 1);
  Juego.latir(m, m.limite);
  assert.equal(m.fase, 'resultado');
  assert.deepEqual(m.puntos, [1, 2, 3]);
  Juego.latir(m, m.limite);
  Juego.latir(m, m.limite);
  Juego.latir(m, m.limite);
  assert.equal(m.fase, 'fin');
});

test('rechaza opciones y datos raros', () => {
  for (const o of [null, {}, { tipo: 'clasico', figura: 99 }, { tipo: 'reloj', minutos: 7 }, { tipo: 'duelo', rondas: 2, nivel: 0 }]) assert.ok(!Juego.opcionesValidas(o));
  for (const l of [null, [], Array(7).fill(null), Array(7).fill(p(NaN, 0)), Array(7).fill({ x: 1, y: 1, r: 0.5, e: false })]) assert.ok(!G.valida(l));
});
