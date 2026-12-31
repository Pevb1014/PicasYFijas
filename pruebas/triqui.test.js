const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../triqui/juego.js');
const S = require('../triqui/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const nueva = (inicia = 0) => ({ fase: 'juego', jugadores: 2, inicia, jugadas: [], ganadores: [], victorias: [0, 0] });
const jugar = (p, lista) => lista.map(j => J.registrar(p, j));

test('gana quien alinea tres, y no se puede repetir casilla', () => {
  const p = nueva(1);
  assert.deepEqual(jugar(p, [0, 0, 9, 3, 1, 4, 2, 5]), [true, false, false, true, true, true, true, false]);
  assert.deepEqual([p.fase, p.ganadores, p.victorias], ['fin', [1], [0, 1]]);
  assert.deepEqual(J.lineaGanadora(J.casillas(p)), [0, 1, 2]);
});

test('empate con el tablero lleno', () => {
  const p = nueva();
  jugar(p, [0, 1, 2, 4, 3, 5, 7, 6, 8]);
  assert.deepEqual([p.fase, p.ganadores, p.victorias], ['fin', [0, 1], [0, 0]]);
});

test('la máquina difícil nunca pierde', () => {
  let ganadas = 0;
  for (let k = 0; k < 200; k++) {
    const p = nueva(k % 2);
    while (p.fase === 'juego') J.registrar(p, J.jugarMaquina(p, J.turno(p) ? 'dificil' : k % 4 < 2 ? 'normal' : 'facil'));
    assert.notDeepEqual(p.ganadores, [0]);
    ganadas += p.ganadores.length === 1;
  }
  assert.ok(ganadas > 60);
});

test('en línea, con mensajes perdidos y revancha', () => {
  const ps = [true, false].map(anfitrion => S.crear({ codigo: 'ABCDEF', anfitrion, nombre: '', jugadores: 2 }));
  const r = red(S, ps, () => Math.random() < 0.4);
  for (let i = 0; i < 100; i++) r.repartir(1);
  for (let ronda = 0; ronda < 2; ronda++) {
    for (let i = 0; i < 300 && ps.some(p => p.fase === 'juego'); i++) {
      const p = ps.find(x => x.fase === 'juego' && J.turno(x) === A.yo(x.sala));
      if (p) J.registrar(p, J.jugarMaquina(p, 'facil'));
      r.repartir(1);
    }
    assert.ok(ps.every(p => p.fase === 'fin'));
    assert.deepEqual(ps[0].jugadas, ps[1].jugadas);
    ps.forEach(p => S.nuevaRonda(p));
  }
});

test('entre tres: tablero de 5 × 5, tres en línea y turnos en orden', () => {
  const p = { ...nueva(2), jugadores: 3, victorias: [0, 0, 0] };
  jugar(p, [0, 24, 5, 1, 20, 6]);
  assert.deepEqual([J.turno(p), p.fase, J.casillas(p)[24]], [2, 'juego', 0]);
  assert.deepEqual(jugar(p, [2, 4]), [true, false]);
  assert.deepEqual([p.fase, p.ganadores, p.victorias, J.lineaGanadora(J.casillas(p))], ['fin', [2], [0, 0, 1], [0, 1, 2]]);
  // Tres seguidas que dan la vuelta al borde no son una línea.
  const q = { ...nueva(), jugadores: 3, victorias: [0, 0, 0] };
  jugar(q, [3, 20, 15, 4, 21, 16, 5]);
  assert.equal(q.fase, 'juego');
});
