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
// Si alguien se queda con todo, nadie agrega más.
const acaba = m => { if (m.fase === 'quiebra') J.accion(m, 0, { t: 'parar', si: true }, 0); return m.fase === 'cierre'; };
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
    for (let i = 0; !acaba(m); i++) {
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
    if (p === ps[2] || ps[0].mesa.fase === 'quiebra') vencer(); // el tercero nunca juega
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
    for (; !acaba(m); i++) {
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

test('cada uno empieza con su monto, gana quien más gana y las cuentas cuadran', () => {
  const m = J.crearMesa({ opciones: { base: 1000, vueltas: 0, montos: [50000, 5000, null] }, jugadores: 3, modo: 'local' }, 0);
  assert.deepEqual([m.montos, m.puntos, m.pozo], [[50000, 5000, 20000], [49000, 4000, 19000], 3000]);
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(1));
  J.accion(m, 1, { t: 'lanzar' }, 0, dado(3));
  J.accion(m, 1, { t: 'apostar', monto: 3000 }, 0, dado(6));
  J.accion(m, 0, { t: 'parar', si: true }, 0);
  J.latir(m, m.limite);
  assert.deepEqual(m.ganadores, [1], 'tiene menos que los otros, pero fue quien ganó');
  assert.deepEqual([m.repartido, m.pozo], [1000, 0]);
  assert.deepEqual(m.puntos, [48334, 7333, 19333]);
  assert.deepEqual(m.saldo, [-1666, 2333, -667]);
  assert.deepEqual(J.pagos(m.saldo), [{ de: 0, a: 1, monto: 1666 }, { de: 2, a: 1, monto: 667 }]);
  // La revancha empieza con los mismos montos y acumula.
  const otra = J.crearMesa({ opciones: { base: 1000, vueltas: 0, montos: [50000, 5000, null] }, jugadores: 3, modo: 'local', anterior: m }, 0);
  assert.deepEqual([otra.montos, otra.saldo], [m.montos, m.saldo]);
  J.accion(otra, 0, { t: 'parar', si: true }, 0);
  J.latir(otra, otra.limite);
  assert.deepEqual([otra.saldo, otra.partidas], [m.saldo, 2]);
});

test('las cuentas siempre quedan en cero, con montos y partidas al azar', () => {
  for (let k = 0; k < 400; k++) {
    const n = 2 + k % 7, montos = Array.from({ length: n }, () => 100 * (1 + Math.floor(Math.random() * 300)));
    const opciones = { base: J.BASES[k % 3], vueltas: 5, montos }, total = montos.reduce((a, b) => a + b);
    let m = null;
    for (let ronda = 0; ronda < 2; ronda++) {
      m = J.crearMesa({ opciones, jugadores: n, modo: 'maquina', anterior: m }, 0);
      while (!acaba(m)) assert.ok(J.accion(m, m.turno, J.jugarMaquina(m, m.turno, ['facil', 'normal', 'dificil'][m.turno % 3]), 0));
      J.latir(m, 1e6);
      assert.equal(suma(m), total);
    }
    const queda = [...m.saldo], pagos = J.pagos(m.saldo);
    assert.equal(queda.reduce((a, b) => a + b), 0);
    for (const { de, a, monto } of pagos) { assert.ok(monto > 0 && de !== a); queda[de] += monto; queda[a] -= monto; }
    assert.ok(queda.every(x => x === 0) && pagos.length < n);
  }
});

test('en línea cada quien envía su monto y no puede cambiarlo; los inválidos no cuentan', () => {
  const montos = [30000, 7500, 150]; // el último no es múltiplo de 100
  const ps = montos.map((monto, i) => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: `J${i}`, jugadores: 3, opciones: { base: 1000, vueltas: 5 }, propio: { monto } }));
  const r = red(S, ps, () => Math.random() < 0.4);
  for (let i = 0; i < 40; i++) r.repartir(1);
  const espera = ps[0].nombres.map(n => [30000, 7500, 20000][n.slice(1)]);
  for (const p of ps) assert.deepEqual(p.mesa.montos, espera);
  ps[1].propio = { monto: 900000 };
  for (let i = 0; i < 40; i++) r.repartir(1);
  ps[0].mesa.fase = 'fin';
  S.revancha(ps[0]);
  assert.deepEqual(ps[0].mesa.montos, espera);
  for (const malo of [0, -100, 150, 1e9, '100', null]) assert.ok(!J.opcionesValidas({ base: 100, vueltas: 5, montos: [malo === null ? undefined : malo] }), String(malo));
});

test('se puede agregar dinero en cualquier momento, y cuenta como puesto, no como ganado', () => {
  const m = J.crearMesa({ opciones: { base: 1000, vueltas: 5, montos: [5000, 20000] }, jugadores: 2, modo: 'local' }, 0);
  const agregar = (j, monto, serie = 1) => J.accion(m, j, { t: 'agregar', monto, serie }, 0);
  for (const malo of [0, -100, 150, 1.5, '100', null, NaN, J.MONTO.max]) assert.ok(!agregar(0, malo), String(malo));
  assert.ok(!agregar(0, 1000, 2), 'era para otra partida');
  assert.ok(agregar(1, 3000), 'no hace falta que sea su turno');
  assert.deepEqual([m.puntos, m.montos, J.neto(m, 1)], [[4000, 22000], [5000, 23000], -1000]);
  m.pozo += 20000;
  m.montos[1] += 20000;
  J.accion(m, 0, { t: 'lanzar' }, 0, dado(2));
  assert.equal(J.maximo(m), 4000);
  assert.ok(agregar(0, 10000) && J.maximo(m) === 14000);
  J.accion(m, 0, { t: 'apostar', monto: 14000 }, 0, dado(6));
  assert.equal(J.neto(m, 0), 13000);
  // La revancha empieza con lo puesto al principio.
  m.fase = 'cierre';
  J.latir(m, 1e6);
  assert.deepEqual(J.crearMesa({ opciones: { base: 1000, vueltas: 5, montos: [5000, 20000] }, jugadores: 2, modo: 'local', anterior: m }, 0).montos, [5000, 20000]);
  assert.ok(!agregar(0, 1000), 'ya terminó');
});

test('si uno se queda con todo, los demás pueden agregar y seguir', () => {
  const quiebra = (modo, vueltas = 0) => {
    const m = nueva(2, modo, vueltas);
    m.fase = 'decidir';
    Object.assign(m, { dado: 2, pozo: 200, puntos: [3800, 0] });
    J.accion(m, 0, { t: 'apostar', monto: 200 }, 0, dado(6));
    return m;
  };
  const m = quiebra('linea');
  assert.deepEqual([m.fase, m.limite, m.puntos], ['quiebra', J.TIEMPOS.quiebra, [4000, 0]]);
  assert.ok(!J.accion(m, 0, { t: 'lanzar' }, 0) && !J.accion(m, 0, { t: 'pasar' }, 0));
  J.accion(m, 0, { t: 'agregar', monto: 500, serie: 1 }, 0);
  assert.equal(m.fase, 'quiebra', 'quien agregó ya tenía');
  J.accion(m, 1, { t: 'agregar', monto: 1000, serie: 1 }, 0);
  assert.deepEqual([m.fase, m.turno, m.pozo, m.puntos], ['lanzar', 1, 200, [4400, 900]]);
  const nadie = quiebra('linea', 5);
  J.latir(nadie, nadie.limite);
  J.latir(nadie, nadie.limite);
  assert.deepEqual([nadie.fase, nadie.ganadores], ['fin', [0]]);
  const local = quiebra('local', 5);
  assert.equal(local.limite, 0, 'en un solo dispositivo no hay afán');
  assert.ok(J.accion(local, 0, { t: 'parar', si: true }, 0) && local.fase === 'cierre');
  assert.equal(quiebra('maquina').fase, 'cierre', 'las máquinas no agregan');
});
