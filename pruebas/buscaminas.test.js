const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../buscaminas/juego.js');
const S = require('../buscaminas/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

test('números, vecinas y apertura de ceros', () => {
  const t = { columnas: 4, filas: 3, minas: 1 }, nums = J.numeros(t, [0]), abiertas = new Set();
  assert.deepEqual(nums, [-1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0]);
  J.abrir(t, nums, abiertas, 11);
  assert.equal(abiertas.size, 11);
  abiertas.clear();
  J.abrir(t, nums, abiertas, 11, new Set([9]));
  assert.ok(!abiertas.has(9), 'una celda marcada no se abre sola');
});

for (const nombre of Object.keys(J.TABLEROS)) test(`tablero ${nombre}: sin adivinar y con el comienzo despejado`, () => {
  const t = J.TABLEROS[nombre];
  for (let k = 0; k < 6; k++) {
    const { minas, inicio } = J.crearTablero(nombre), nums = J.numeros(t, minas);
    assert.equal(new Set(minas).size, t.minas);
    assert.equal(nums[inicio], 0);
    assert.ok(J.tieneLogica(t, nums, inicio));
  }
});

test('un tablero de cara o sello no pasa', () => {
  // La última fila esconde una mina en una de dos celdas que ningún número distingue.
  const t = { columnas: 2, filas: 4, minas: 1 };
  assert.ok(!J.tieneLogica(t, J.numeros(t, [6]), 0));
});

const jugando = n => { const m = J.crearMesa({ opciones: { tablero: 'pequeno' }, jugadores: n }, 0); J.latir(m, 4000); return m; };
test('solo: una mina termina; entre varios, sigue y gana quien despeje', () => {
  const m = jugando(1), serie = 1;
  assert.equal(m.limite, 0);
  assert.ok(J.accion(m, 0, { t: 'mina', serie }, 9000));
  assert.deepEqual([m.fase, m.ganadores, m.duro], ['fin', [], 5000]);
  const n = jugando(3);
  assert.ok(J.accion(n, 1, { t: 'mina', serie }, 1) && J.accion(n, 1, { t: 'avance', serie, total: 30 }, 1));
  assert.ok(!J.accion(n, 1, { t: 'avance', serie, total: 20 }, 1) && !J.accion(n, 1, { t: 'avance', serie, total: 72 }, 1) && !J.accion(n, 1, { t: 'avance', serie: 9, total: 40 }, 1));
  J.accion(n, 2, { t: 'avance', serie, total: 71 }, 1);
  assert.deepEqual([n.fase, n.ganadores, n.victorias, n.minasPisadas], ['fin', [2], [0, 0, 1], [0, 1, 0]]);
  const q = jugando(2);
  J.accion(q, 0, { t: 'avance', serie, total: 40 }, 1);
  J.latir(q, q.limite);
  assert.deepEqual([q.fase, q.ganadores], ['fin', [0]]);
});

test('en línea: mismo tablero para todos, aunque se pierdan mensajes, y revancha', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: { tablero: 'pequeno' } }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  ps[0].mesa.limite = 1; S.latir(ps[0]); repartir();
  for (const p of ps) assert.deepEqual(p.mesa.minas, ps[0].mesa.minas);
  S.hacer(ps[2], { t: 'avance', serie: 1, total: 71 });
  repartir();
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.ganadores], ['fin', [2]]);
  S.revancha(ps[0]); repartir();
  assert.ok(ps.every(p => p.mesa.serie === 2 && p.mesa.fase === 'previa'));
});
