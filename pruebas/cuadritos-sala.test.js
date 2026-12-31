const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../cuadritos/juego.js');
const S = require('../cuadritos/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

// Aquí empieza siempre el primer asiento; el sorteo se prueba en quien-empieza.test.js.
require('../comun/asientos.js').sortear = () => 0;

const crear = (jugadores, cuantos = jugadores) => Array.from({ length: cuantos }, (_, i) =>
  S.crear({ codigo: 'ABCDEF', anfitrion: i === 0, nombre: `J${i}`, jugadores: i ? 2 : jugadores, n: i ? 5 : 7 }));
const turno = p => J.tablero(p.n, p.inicia, p.jugadas, p.jugadores).turno;

for (const n of [2, 3, 4]) test(`partida de ${n} con mensajes perdidos, y revancha`, () => {
  const ps = crear(n);
  const r = red(S, ps, () => Math.random() < 0.4);
  const hasta = (listo, que) => { for (let i = 0; !listo(); i++) { assert.ok(i < 200, que); r.repartir(1); } };
  hasta(() => ps.every(p => p.fase === 'juego'), 'no empieza');
  assert.ok(ps.every(p => p.n === 7 && p.jugadores === n));
  // Los asientos van por orden de llegada, y todos ven el mismo.
  for (const p of ps) assert.deepEqual(p.nombres, ps[0].nombres);
  assert.deepEqual([...ps[0].nombres].sort(), ps.map((_, i) => `J${i}`));
  for (let ronda = 1; ronda <= 2; ronda++) {
    while (ps.some(p => p.fase === 'juego')) {
      const p = ps.find(x => x.fase === 'juego' && turno(x) === A.yo(x.sala));
      if (p) J.registrar(p, J.jugarMaquina(7, p.jugadas, 'normal', n));
      r.repartir(1);
    }
    for (const p of ps) assert.deepEqual([p.jugadas, p.victorias, p.ganadores], [ps[0].jugadas, ps[0].victorias, ps[0].ganadores]);
    if (ronda === 1) { for (const p of ps) { S.nuevaRonda(p); r.repartir(1); } }
    assert.ok(ps.every(p => p.inicia === ps[0].inicia));
  }
  assert.equal(ps[0].inicia, 1);
});

test('nadie más entra cuando está completa', () => {
  const ps = crear(3, 4);
  red(S, ps).repartir();
  assert.deepEqual(ps.map(p => p.fase), ['juego', 'juego', 'juego', 'espera']);
  assert.ok(ps[3].sala.llena);
});

test('ignora mensajes inválidos y jugadas fuera de turno o de otro', () => {
  const [a, b, c] = crear(3), ultimos = {};
  red(S, [a, b, c]).repartir();
  const probar = (p, cambios) => {
    const m = { ...S.publico(p), ...cambios };
    if (S.presentar(a, m)) ultimos[m.clave] = m;
    S.avanzar(a, ultimos);
  };
  for (const m of [null, 5, {}, { tipo: 'estado' }]) assert.equal(S.presentar(a, m), false);
  probar(b, { jugadas: [4] });
  assert.deepEqual(a.jugadas, [], 'no es su turno');
  J.registrar(a, 10);
  probar(c, { jugadas: [10, 20] });
  probar(b, { jugadas: [10, 10] });
  probar(b, { jugadas: [11, 12] });
  probar(b, { jugadas: [10, 999] });
  assert.deepEqual(a.jugadas, [10]);
  probar(b, { jugadas: [10, 20, 30] });
  assert.deepEqual(a.jugadas, [10, 20], 'la siguiente es del tercero');
});
