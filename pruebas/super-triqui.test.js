const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../super-triqui/juego.js');
const S = require('../super-triqui/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const nueva = (libre = false, inicia = 0) => ({ fase: 'juego', libre, inicia, jugadas: [], ganadores: [], victorias: [0, 0] });
const jugar = (p, lista) => lista.map(j => J.registrar(p, j));

test('la casilla decide el tablerito del rival', () => {
  const p = nueva();
  assert.deepEqual(jugar(p, [2, 0, 18, 18, 1]), [true, false, true, false, true]);
  assert.equal(J.estado(p).destino, 1);
  const q = nueva(true);
  assert.deepEqual(jugar(q, [2, 80, 2, 81, -1]), [true, true, false, false, false]);
  assert.equal(J.estado(q).destino, -1);
});

test('ganar un tablerito lo cierra, y mandar a uno cerrado deja elegir', () => {
  const p = nueva();
  assert.ok(jugar(p, [0, 1, 9, 2, 18, 3, 27, 4]).every(Boolean));
  assert.equal(J.estado(p).tableros[0], -1);
  const q = nueva(true);
  jugar(q, [0, 40, 1, 41, 2]);
  assert.equal(J.estado(q).tableros[0], 0);
  assert.ok(!J.registrar(q, 5), 'cerrado');
  const e = J.estado({ ...q, libre: false });
  assert.equal(e.destino, 2);
  jugar(q, [9]);
  assert.equal(J.estado({ ...q, libre: false }).destino, -1);
});

test('gana quien alinea tres tableritos', () => {
  const p = nueva(true);
  // X gana los tableritos 0, 1 y 2; O juega suelto.
  jugar(p, [0, 30, 1, 40, 2, 50, 9, 60, 10, 70, 11, 80, 18, 28, 19, 44]);
  assert.equal(p.fase, 'juego');
  J.registrar(p, 20);
  assert.deepEqual([p.fase, p.ganadores, p.victorias], ['fin', [0], [1, 0]]);
  assert.ok(!J.registrar(p, 80) && J.jugadasValidas(p) && !J.jugadasValidas({ ...p, jugadas: [0, 0] }));
});

test('cada nivel le gana al anterior', () => {
  const duelo = (a, b, partidas) => {
    let puntos = 0;
    for (let k = 0; k < partidas; k++) {
      const p = nueva(k % 4 > 1, k % 2);
      while (p.fase === 'juego') assert.ok(J.registrar(p, J.jugarMaquina(p, J.estado(p).turno ? b : a, Math.random, 20)));
      puntos += p.ganadores.length > 1 ? 0.5 : p.ganadores[0] === 1 ? 1 : 0;
    }
    return puntos / partidas;
  };
  const normal = duelo('facil', 'normal', 40), dificil = duelo('normal', 'dificil', 48);
  console.log('Normal contra fácil:', normal, 'Difícil contra normal:', dificil);
  assert.ok(normal > 0.7 && dificil > 0.6);
});

test('en línea, con mensajes perdidos y revancha', () => {
  const ps = [true, false].map(anfitrion => S.crear({ codigo: 'ABCDEF', anfitrion, nombre: '', jugadores: 2, libre: !anfitrion }));
  const r = red(S, ps, () => Math.random() < 0.4);
  for (let i = 0; i < 100; i++) r.repartir(1);
  assert.ok(ps.every(p => p.libre === false), 'manda la regla del anfitrión');
  for (let ronda = 0; ronda < 2; ronda++) {
    for (let i = 0; i < 1000 && ps.some(p => p.fase === 'juego'); i++) {
      const p = ps.find(x => x.fase === 'juego' && J.estado(x).turno === A.yo(x.sala));
      if (p) J.registrar(p, J.jugarMaquina(p, 'facil'));
      r.repartir(1);
    }
    assert.ok(ps.every(p => p.fase === 'fin'));
    assert.deepEqual(ps[0].jugadas, ps[1].jugadas);
    ps.forEach(p => S.nuevaRonda(p));
  }
});
