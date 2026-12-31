const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const sorteo = A.sortear;
const sala = (S, n, extra = {}) => {
  const ps = Array.from({ length: n }, (_, i) => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: n, ...extra }));
  const r = red(S, ps, () => Math.random() < 0.3);
  for (let i = 0; i < 40; i++) r.repartir(1);
  return { ps: ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala)), r };
};

test('el sorteo es parejo entre todos los asientos', () => {
  for (const n of [2, 3, 8]) {
    const veces = Array(n).fill(0);
    for (let i = 0; i < 8000; i++) veces[A.sortear(n)]++;
    assert.ok(veces.every(v => Math.abs(v - 8000 / n) < 8000 / n * 0.2), String(veces));
  }
});

test('por turnos: todos ven al mismo primero, sea quien sea, y la revancha rota', () => {
  for (const [ruta, n, extra] of [['triqui', 3], ['cuatro', 2], ['super-triqui', 2, { libre: false }], ['cuadritos', 4, { n: 5 }], ['picas-y-fijas', 3], ['batalla-naval', 2]]) {
    const S = require(`../${ruta}/sala.js`);
    for (let k = 0; k < n; k++) {
      A.sortear = () => k;
      const { ps } = sala(S, n, extra);
      A.sortear = sorteo;
      assert.deepEqual(ps.map(p => p.inicia), Array(n).fill(k), ruta);
      for (const p of ps) S.nuevaRonda(p);
      assert.deepEqual(ps.map(p => p.inicia), Array(n).fill((k + 1) % n), ruta);
    }
  }
});

test('con anfitrión que dirige: se sortea en línea y en un solo dispositivo no', () => {
  for (const [ruta, opciones, jugadores] of [['guayabita', { base: 100, vueltas: 5 }, 3], ['ahorcado', { pone: 'turnos', vueltas: 1 }, 3], ['tangram', { tipo: 'creativo' }, 3], ['dibuja', { vueltas: 1, tiempo: 60 }, 3]]) {
    const J = require(`../${ruta}/juego.js`), vistos = new Set();
    for (let i = 0; i < 200; i++) vistos.add(J.crearMesa({ opciones, jugadores, modo: 'linea' }, 0).inicio);
    assert.equal(vistos.size, 3, ruta);
    const m = J.crearMesa({ opciones, jugadores, modo: 'linea' }, 0);
    assert.equal(J.crearMesa({ opciones, jugadores, modo: 'linea', anterior: m }, 0).inicio, (m.inicio + 1) % 3);
    if (ruta !== 'dibuja') assert.equal(J.crearMesa({ opciones, jugadores, modo: 'local' }, 0).inicio, 0);
  }
});

test('un primero inválido no daña la sala', () => {
  const invitado = A.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: '', jugadores: 2 }), dueno = A.crear({ codigo: 'ABCDEF', anfitrion: true, nombre: '', jugadores: 2 });
  A.recibir(dueno, A.publico(invitado));
  for (const malo of [7, -1, 1.5, 'x', null, undefined]) {
    assert.ok(A.recibir(invitado, { ...A.publico(dueno), empieza: malo }));
    assert.equal(A.inicia(invitado), 0);
  }
});
