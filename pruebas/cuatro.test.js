const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../cuatro/juego.js');
const S = require('../cuatro/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const nueva = (jugadores = 2, inicia = 0) => ({ fase: 'juego', jugadores, inicia, jugadas: [], ganadores: [], victorias: Array(jugadores).fill(0) });
const jugar = (p, lista) => lista.map(j => J.registrar(p, j));

test('las fichas caen, la columna se llena y gana quien alinea cuatro', () => {
  const p = nueva();
  assert.deepEqual(jugar(p, [0, 0, 0, 0, 0, 0, 0, 7, -1, 1.5]), [true, true, true, true, true, true, false, false, false, false]);
  assert.equal(J.casillas(p)[35], 0);
  for (const [lista, g] of [[[0, 0, 1, 1, 2, 2, 3], 0], [[6, 0, 6, 0, 5, 0, 5, 0], 1], [[0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], 0]]) {
    const q = nueva();
    assert.ok(jugar(q, lista).every(Boolean));
    assert.deepEqual([q.fase, q.ganadores], ['fin', [g]]);
  }
  const t = nueva(3, 1);
  jugar(t, [8, 0, 1, 8, 0, 1, 8, 0, 1, 8]);
  assert.deepEqual([t.fase, t.ganadores, J.casillas(t).length], ['fin', [1], 63]);
});

test('la máquina gana, tapa y mejora con el nivel', () => {
  for (const nivel of ['normal', 'dificil']) {
    const p = nueva();
    jugar(p, [0, 6, 0, 6, 0]);
    assert.equal(J.jugarMaquina(p, nivel), 0, 'tapa');
    jugar(p, [5]);
    assert.equal(J.jugarMaquina(p, nivel), 0, 'gana');
  }
  const ganadas = { facil: 0, normal: 0 };
  for (let k = 0; k < 200; k++) {
    const p = nueva(2, k % 2);
    while (p.fase === 'juego') assert.ok(J.registrar(p, J.jugarMaquina(p, J.turno(p) ? 'normal' : 'facil')));
    if (p.ganadores.length === 1) ganadas[p.ganadores[0] ? 'normal' : 'facil']++;
  }
  assert.ok(ganadas.normal > ganadas.facil * 2, JSON.stringify(ganadas));
});

for (const n of [2, 3]) test(`en línea entre ${n}, con mensajes perdidos y revancha`, () => {
  const ps = Array.from({ length: n }, (_, i) => S.crear({ codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: i ? 2 : n }));
  const r = red(S, ps, () => Math.random() < 0.4);
  for (let i = 0; i < 100; i++) r.repartir(1);
  for (let ronda = 0; ronda < 2; ronda++) {
    for (let i = 0; i < 900 && ps.some(p => p.fase === 'juego'); i++) {
      const p = ps.find(x => x.fase === 'juego' && J.turno(x) === A.yo(x.sala));
      if (p) J.registrar(p, J.jugarMaquina(p, 'facil'));
      r.repartir(1);
    }
    for (const p of ps) assert.deepEqual([p.fase, p.jugadas], ['fin', ps[0].jugadas]);
    ps.forEach(p => S.nuevaRonda(p));
  }
});
