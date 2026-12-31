const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../culebrita/juego.js');
const S = require('../culebrita/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const OPC = { velocidad: 'normal', paredes: true, tiempo: 60, nivel: 'normal' };
const nueva = (jugadores, modo = 'local', opc = {}) => {
  const m = J.crearMesa({ opciones: { ...OPC, ...opc }, jugadores, modo }, 0);
  J.latir(m, 4000);
  return m;
};
const paso = m => { m.paso = 0; J.latir(m, 5000); };

test('come, crece, choca y no se devuelve', () => {
  const m = nueva(1);
  assert.deepEqual([m.fase, m.limite], ['jugar', 0]);
  const x = m.culebras[0], [cabeza] = x.cuerpo;
  m.comida = [cabeza - 20];
  paso(m);
  assert.deepEqual([x.cuerpo.length, m.puntos, m.comida.length], [4, [1], 1]);
  assert.ok(!J.accion(m, 0, { t: 'girar', d: 2 }, 0) && !J.accion(m, 0, { t: 'girar', d: 9 }, 0) && !J.accion(m, 5, { t: 'girar', d: 1 }, 0));
  // Dos giros seguidos sin perder ninguno.
  assert.ok(J.accion(m, 0, { t: 'girar', d: 3 }, 0) && J.accion(m, 0, { t: 'girar', d: 2 }, 0));
  m.comida = [0];
  paso(m); paso(m);
  assert.equal(x.cuerpo[0], cabeza - 1);
  for (let i = 0; i < 30 && m.fase === 'jugar'; i++) paso(m);
  assert.equal(m.fase, 'fin');
});

test('bordes que se atraviesan', () => {
  assert.deepEqual([J.vecina(5, 0, true), J.vecina(5, 0, false), J.vecina(19, 1, false), J.vecina(19, 1, true)], [-1, 385, 0, -1]);
});

test('entre varias: choque, castigo, regreso y tiempo', () => {
  const m = nueva(2), [a, b] = m.culebras;
  a.cuerpo = [210, 209, 208]; a.d = 1;
  b.cuerpo = [212, 213, 214]; b.d = 3;
  m.comida = [0, 1]; m.puntos = [5, 1];
  paso(m);
  assert.deepEqual([a.cuerpo, b.cuerpo, m.puntos], [[], [], [2, 0]], 'de frente chocan las dos');
  a.vuelve = b.vuelve = 0;
  paso(m);
  assert.ok(a.cuerpo.length === 3 && b.cuerpo.length === 3);
  m.limite = 5000;
  J.latir(m, 5000);
  assert.deepEqual([m.fase, m.ganadores], ['fin', [0]]);
});

test('pausa: guarda el tiempo que faltaba y solo fuera de línea', () => {
  const m = nueva(2);
  assert.ok(J.accion(m, 0, { t: 'pausa' }, 14000));
  assert.ok(!J.latir(m, 1e9));
  J.accion(m, 0, { t: 'seguir' }, 1e6);
  J.latir(m, 1e6 + 3000);
  assert.equal(m.limite - 1e6 - 3000, 50000);
  assert.ok(!J.accion(nueva(2, 'linea'), 0, { t: 'pausa' }, 0));
});

test('las máquinas comen y mejoran con el nivel', () => {
  const total = {};
  for (const nivel of ['facil', 'normal', 'dificil']) {
    total[nivel] = 0;
    for (let k = 0; k < 12; k++) {
      const m = nueva(4, 'maquina', { nivel, paredes: k % 2 === 0 });
      for (let i = 0, t = 5000; i < 375; i++, t += 160) {
        m.paso = 0; m.limite = 1e12;
        J.latir(m, t);
        const todas = m.culebras.flatMap(x => x.cuerpo);
        assert.equal(new Set(todas).size, todas.length, 'encima');
      }
      total[nivel] += m.puntos.slice(1).reduce((x, y) => x + y) / 36;
    }
  }
  console.log('Puntos por minuto:', total);
  assert.ok(total.facil < total.normal && total.normal < total.dificil + 2);
});

test('en línea: los giros llegan aunque se pierdan mensajes', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: OPC }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  ps[0].mesa.limite = 1; S.latir(ps[0]); repartir();
  assert.ok(ps.every(p => p.mesa.fase === 'jugar'));
  S.hacer(ps[1], { t: 'girar', d: 3 }); S.hacer(ps[2], { t: 'girar', d: 3 });
  repartir();
  for (const p of ps) assert.deepEqual(p.mesa.culebras.map(x => x.giros), [[], [3], [3]]);
  ps[0].mesa.paso = 1; S.latir(ps[0]); repartir();
  for (const p of ps) assert.deepEqual(p.mesa.culebras, ps[0].mesa.culebras);
  ps[0].mesa.limite = 1; S.latir(ps[0]); S.revancha(ps[0]); repartir();
  assert.ok(ps.every(p => p.mesa.fase === 'previa'));
});
