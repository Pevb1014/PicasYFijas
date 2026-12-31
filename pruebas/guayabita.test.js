const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../guayabita/juego.js');
const S = require('../guayabita/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

// Aquí empieza siempre el primer asiento; el sorteo se prueba en quien-empieza.test.js.
require('../comun/asientos.js').sortear = () => 0;

const nueva = (jugadores = 2, modo = 'local', vueltas = 5) => J.crearMesa({ opciones: { base: 100, vueltas }, jugadores, modo }, 0);
const dado = n => () => (n - 0.5) / 6;
const suma = m => m.pozo + m.puntos.reduce((a, b) => a + b);

test('1 pone una base y 6 la toma', () => {
  const m = nueva(3);
  assert.deepEqual([m.pozo, m.puntos], [300, [1900, 1900, 1900]]);
  assert.ok(!J.accion(m, 1, { t: 'lanzar' }, 0, dado(1)), 'no es su turno');
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(1));
  J.accion(m, 1, { t: 'lanzar' }, 0, dado(6));
  assert.deepEqual([m.pozo, m.puntos, m.turno, m.fase], [300, [1800, 2000, 1900], 2, 'lanzar']);
});

test('de 2 a 5 se puede apostar: mayor gana, igual o menor pierde', () => {
  const m = nueva(3), apostar = (j, primero, segundo, monto) => {
    J.accion(m, j, { t: 'lanzar' }, 0, dado(primero));
    assert.equal(m.fase, 'decidir');
    return J.accion(m, j, { t: 'apostar', monto }, 0, dado(segundo));
  };
  assert.ok(apostar(0, 3, 4, 200));
  assert.deepEqual([m.pozo, m.puntos[0]], [100, 2100]);
  assert.ok(apostar(1, 3, 3, 100));
  assert.deepEqual([m.pozo, m.puntos[1]], [200, 1800]);
  for (const malo of [0, -100, 210, 15, 1.5, '100', null, NaN]) {
    if (m.fase === 'lanzar') J.accion(m, 2, { t: 'lanzar' }, 0, dado(5));
    assert.ok(!J.accion(m, 2, { t: 'apostar', monto: malo }, 0, dado(6)), String(malo));
  }
  assert.ok(J.accion(m, 2, { t: 'pasar' }, 0));
  assert.deepEqual([m.pozo, m.turno, m.vuelta], [200, 0, 2]);
});

test('si el pozo se vacía, todos ponen otra base; solo se apuesta lo que se puede pagar', () => {
  const m = nueva();
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(2));
  J.accion(m, 0, { t: 'apostar', monto: 200 }, 0, dado(6));
  assert.deepEqual([m.pozo, m.puntos, m.historia.at(-1).repuso], [200, [2000, 1800], true]);
  Object.assign(m, { pozo: 3750, puntos: [200, 50] });
  assert.equal(J.maximo(m), 50);
  J.accion(m, 1, { t: 'lanzar' }, 0, dado(2));
  assert.ok(!J.accion(m, 1, { t: 'apostar', monto: 60 }, 0) && J.accion(m, 1, { t: 'apostar', monto: 50 }, 0, dado(1)));
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(1));
  J.accion(m, 1, { t: 'lanzar' }, 0, dado(4));
  assert.deepEqual([m.historia.at(-1).tipo, m.turno, m.puntos[1]], ['sin', 0, 0]);
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(1));
  J.accion(m, 1, { t: 'lanzar' }, 0, dado(6));
  assert.equal(m.puntos[1], 100, 'un 6 lo salva');
});

test('la partida termina, el dinero se conserva y las máquinas juegan legal', () => {
  const ganadas = { facil: 0, normal: 0, dificil: 0 };
  for (let k = 0; k < 900; k++) {
    const niveles = ['facil', 'normal', 'dificil'], m = nueva(3, 'maquina', 10), giro = k % 3;
    for (let i = 0; m.fase !== 'cierre'; i++) {
      assert.ok(i < 100 && J.accion(m, m.turno, J.jugarMaquina(m, m.turno, niveles[(m.turno + giro) % 3]), 0));
      assert.ok(suma(m) === 6000 && m.pozo >= 0 && m.puntos.every(x => x >= 0 && x % 10 === 0));
    }
    J.latir(m, 1e6);
    assert.equal(m.fase, 'fin');
    m.ganadores.forEach(j => ganadas[niveles[(j + giro) % 3]]++);
  }
  console.log('Partidas ganadas de 900:', ganadas);
  assert.ok(ganadas.facil < ganadas.dificil);
});

test('en línea: mensajes perdidos, alguien que no juega y revancha', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: { base: i ? 100 : 500, vueltas: 5 } }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 40; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  assert.ok(ps.every(p => p.mesa.base === 500 && p.mesa.fase === 'previa'));
  const vencer = () => { ps[0].mesa.limite = 1; S.latir(ps[0]); repartir(); };
  vencer();
  while (ps[0].mesa.fase !== 'cierre') {
    const p = ps[ps[0].mesa.turno];
    if (p === ps[2]) vencer(); // nunca juega
    else { S.hacer(p, J.jugarMaquina(p.mesa, A.yo(p.sala), 'facil')); repartir(); }
  }
  assert.deepEqual(ps[0].mesa.ausentes, [false, false, true]);
  vencer();
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.puntos], ['fin', ps[0].mesa.puntos]);
  S.revancha(ps[0]);
  repartir();
  assert.ok(ps.every(p => p.mesa.fase === 'previa' && p.mesa.turno === 1));
});

test('sin límite: sigue hasta que alguien se queda con todo', () => {
  const largos = [];
  for (let k = 0; k < 300; k++) {
    const n = 2 + k % 3, m = nueva(n, 'maquina', 0);
    let i = 0;
    for (; m.fase !== 'cierre'; i++) {
      assert.ok(i < 200000, 'no termina');
      J.accion(m, m.turno, J.jugarMaquina(m, m.turno, ['facil', 'normal', 'dificil'][k % 3]), 0);
    }
    assert.equal(m.pozo, 0);
    assert.equal(m.puntos.filter(Boolean).length, 1);
    assert.equal(suma(m), 2000 * n);
    largos.push(m.vuelta);
  }
  largos.sort((a, b) => a - b);
  console.log('Vueltas hasta quedarse con todo: mitad', largos[150], 'máximo', largos.at(-1));
});

test('sin límite: en línea termina cuando todos quieren, sin esperar a los ausentes', () => {
  const quiere = (m, j, si = true) => J.accion(m, j, { t: 'parar', si }, 100);
  assert.ok(!quiere(nueva(2, 'linea', 5), 0), 'con vueltas no se puede');
  const m = nueva(3, 'linea', 0);
  J.latir(m, 5000);
  assert.ok(quiere(m, 2) && !quiere(m, 2));
  assert.ok(quiere(m, 2, false) && quiere(m, 2) && quiere(m, 1));
  assert.equal(m.fase, 'lanzar');
  assert.ok(!J.accion(m, 0, { t: 'parar', si: 'x' }, 100));
  J.latir(m, m.limite, dado(1)); // el primero dejó pasar su turno
  assert.equal(m.fase, 'cierre');
  J.latir(m, m.limite);
  assert.deepEqual([m.fase, m.ganadores], ['fin', [1, 2]]);
  const todos = nueva(2, 'linea', 0);
  quiere(todos, 0);
  assert.equal(todos.fase, 'previa');
  quiere(todos, 1);
  assert.equal(todos.fase, 'cierre');
  const local = nueva(2, 'local', 0);
  quiere(local, 0);
  assert.equal(local.fase, 'cierre');
});
