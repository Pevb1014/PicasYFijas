const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../cuadritos/juego.js');

const linea = (n, fila, col, dir) => J.geometria(n).lineas.findIndex(l => l.fila === fila && l.col === col && l.dir === dir);

test('el borde ya cuenta: esquina con 2 líneas, pared con 3, centro con 4', () => {
  for (const n of J.TAMANOS) {
    const g = J.geometria(n);
    assert.equal(g.lineas.length, 2 * n * (n - 1));
    assert.deepEqual([g.porCaja[0].length, g.porCaja[1].length, g.porCaja[n + 1].length], [2, 3, 4]);
  }
});

test('cierra quien pone la última línea, y juega otra vez', () => {
  const a = linea(5, 0, 0, 'h'), b = linea(5, 0, 0, 'v');
  let t = J.tablero(5, 0, [a]);
  assert.deepEqual([t.turno, t.duenos[0]], [1, null]);
  t = J.tablero(5, 0, [a, b]);
  assert.deepEqual([t.turno, t.duenos[0], t.puntos, t.cerradas], [1, 1, [0, 1], 1]);
});

test('rechaza líneas repetidas o inexistentes', () => {
  const p = { fase: 'juego', n: 5, inicia: 0, jugadores: 2, jugadas: [], victorias: [0, 0] };
  assert.ok(J.registrar(p, 3));
  for (const malo of [3, -1, 40, 1.5, '4', null]) assert.equal(J.registrar(p, malo), false);
  assert.ok(!J.jugadasValidas(5, [1, 1]) && !J.jugadasValidas(6, []) && J.jugadasValidas(7, [83, 0]));
});

function jugar(n, inicia, niveles) {
  const p = { fase: 'juego', n, inicia, jugadores: 2, jugadas: [], victorias: [0, 0] };
  while (p.fase === 'juego') {
    const { turno } = J.tablero(n, inicia, p.jugadas);
    assert.ok(J.registrar(p, J.jugarMaquina(n, p.jugadas, niveles[turno])));
  }
  const { puntos } = J.tablero(n, inicia, p.jugadas);
  assert.equal(puntos[0] + puntos[1], n * n);
  return p.ganadores.length > 1 ? 'empate' : p.ganadores[0];
}
const victorias = (n, partidas, niveles) => {
  let g = 0;
  for (let i = 0; i < partidas; i++) g += jugar(n, i % 2, niveles) === 0;
  return g / partidas;
};

test('normal supera a fácil', () => {
  const v = victorias(5, 40, ['normal', 'facil']);
  console.log('normal contra fácil:', v);
  assert.ok(v > 0.85);
});
for (const [n, partidas] of [[5, 40], [7, 40], [10, 12]]) test(`difícil supera a normal en ${n}×${n}`, () => {
  const v = victorias(n, partidas, ['dificil', 'normal']);
  console.log(`difícil contra normal ${n}×${n}:`, v);
  assert.ok(v > 0.6);
});

test('con 3 y 4 jugadores los turnos rotan y la partida termina', () => {
  for (const jugadores of [3, 4]) {
    assert.equal(J.tablero(5, jugadores - 1, [12], jugadores).turno, 0);
    const p = { fase: 'juego', n: 5, inicia: 1, jugadores, jugadas: [], victorias: Array(jugadores).fill(0) };
    while (p.fase === 'juego') assert.ok(J.registrar(p, J.jugarMaquina(5, p.jugadas, p.jugadas.length < 30 ? 'normal' : 'dificil', jugadores)));
    const { puntos } = J.tablero(5, 1, p.jugadas, jugadores);
    assert.equal(puntos.reduce((a, b) => a + b), 25);
    assert.deepEqual(p.ganadores, puntos.flatMap((x, j) => x === Math.max(...puntos) ? [j] : []));
  }
});
