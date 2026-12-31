const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../domino/juego.js');
const S = require('../domino/sala.js');
const F = require('../domino/fichas.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const nueva = (jugadores, meta = 50, modo = 'maquina') => J.crearMesa({ opciones: { meta }, jugadores, modo }, 0);
const f = (a, b) => J.FICHAS.findIndex(x => x[0] === Math.min(a, b) && x[1] === Math.max(a, b));

test('reparto y salida con el doble más alto', () => {
  assert.equal(J.FICHAS.length, 28);
  for (let k = 0; k < 200; k++) {
    const n = 2 + k % 3, m = nueva(n);
    assert.deepEqual([...m.manos.flat(), ...m.pozo].sort((a, b) => a - b), J.FICHAS.map((_, i) => i));
    assert.ok(m.manos.every(x => x.length === 7));
    const dobles = m.manos.flat().filter(x => J.FICHAS[x][0] === J.FICHAS[x][1]);
    if (dobles.length) assert.equal(m.apertura, dobles.reduce((a, b) => J.FICHAS[b][0] > J.FICHAS[a][0] ? b : a));
    assert.deepEqual(J.jugables(m), [m.apertura]);
  }
});

test('poner, robar solo si hace falta, pasar y trancar', () => {
  const m = nueva(2);
  Object.assign(m, { turno: 0, apertura: -1, cadena: [[2, 5]], origen: 0, manos: [[f(2, 5), f(1, 1)], [f(3, 3), f(0, 0)]], pozo: [f(4, 4)] });
  assert.deepEqual(J.lados(m, f(2, 5)), ['i', 'd']);
  assert.ok(!J.accion(m, 0, { t: 'robar' }, 0) && !J.accion(m, 0, { t: 'pasar' }, 0) && !J.accion(m, 0, { t: 'poner', ficha: f(1, 1), lado: 'd' }, 0));
  assert.ok(!J.accion(m, 1, { t: 'robar' }, 0) && !J.accion(m, 0, { t: 'poner', ficha: f(3, 3), lado: 'd' }, 0));
  assert.ok(J.accion(m, 0, { t: 'poner', ficha: f(2, 5), lado: 'i' }, 0));
  assert.deepEqual([m.cadena, m.origen, m.turno], [[[5, 2], [2, 5]], 1, 1]);
  assert.ok(!J.accion(m, 1, { t: 'pasar' }, 0) && J.accion(m, 1, { t: 'robar' }, 0));
  assert.deepEqual([m.turno, m.manos[1].length, m.faltan[1]], [1, 3, [5]]);
  assert.ok(J.accion(m, 1, { t: 'pasar' }, 0) && J.accion(m, 0, { t: 'pasar' }, 0));
  assert.deepEqual([m.fase, m.trancado, m.ganadorMano, m.puntos], ['mano', true, 0, [14, 0]]);
  assert.ok(J.accion(m, 0, { t: 'seguir' }, 0));
  assert.deepEqual([m.ronda, m.turno, m.apertura], [2, 0, -1]);
});

test('las máquinas juegan legal, la cadena une y los niveles se notan', () => {
  const ganadas = { facil: 0, normal: 0, dificil: 0 }, niveles = Object.keys(ganadas);
  for (let k = 0; k < 600; k++) {
    const m = nueva(3, k % 2 ? 50 : 100);
    for (let i = 0; m.fase !== 'fin'; i++) {
      assert.ok(i < 5000);
      if (m.fase === 'mano') { J.accion(m, 0, { t: 'seguir' }, 0); continue; }
      assert.ok(J.accion(m, m.turno, J.jugarMaquina(m, m.turno, niveles[(m.turno + k) % 3]), 0));
      assert.ok(m.cadena.every((x, c) => !c || m.cadena[c - 1][1] === x[0]));
      assert.equal(m.manos.flat().length + m.pozo.length + m.cadena.length, 28);
    }
    ganadas[niveles[(m.ganadores[0] + k) % 3]]++;
  }
  console.log('Partidas ganadas de 600:', ganadas);
  assert.ok(ganadas.facil < ganadas.normal && ganadas.normal < ganadas.dificil + 25);
});

test('en la mesa ninguna ficha queda encima de otra ni se sale', () => {
  for (let k = 0; k < 150; k++) {
    const m = nueva(2 + k % 3, 0);
    while (m.fase === 'jugar') J.accion(m, m.turno, J.jugarMaquina(m, m.turno, 'facil'), 0);
    const svg = F.cadena(m.cadena, m.origen, -1);
    const r = [...svg.matchAll(/<rect x="(.+?)" y="(.+?)" width="(.+?)" height="(.+?)"/g)].map(x => x.slice(1).map(Number));
    assert.equal(r.length, m.cadena.length);
    r.forEach(([x, y, w, h], i) => {
      assert.ok(x >= -8 && x + w <= 8);
      for (const [x2, y2, w2, h2] of r.slice(i + 1)) assert.ok(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y, 'encima');
    });
  }
});

test('en línea: mensajes perdidos, alguien que no juega y revancha', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: { meta: i ? 100 : 50 } }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  assert.ok(ps.every(p => p.mesa.meta === 50 && !(p !== ps[0] && p.mesa.pozo.length)));
  const vencer = () => { ps[0].mesa.limite = 1; S.latir(ps[0]); repartir(); };
  vencer();
  for (let i = 0; ps[0].mesa.fase !== 'fin'; i++) {
    assert.ok(i < 2000);
    const m = ps[0].mesa, p = ps[m.turno];
    if (m.fase === 'mano' || p === ps[2]) { vencer(); continue; }
    const vista = S.ver(p);
    let a = J.jugarMaquina(vista, m.turno, 'facil');
    if (a.t === 'pasar' && vista.quedan) a = { t: 'robar' };
    S.hacer(p, a);
    repartir();
  }
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.puntos], ['fin', ps[0].mesa.puntos]);
  S.revancha(ps[0]);
  repartir();
  assert.ok(ps.every(p => p.mesa.fase === 'previa'));
});
