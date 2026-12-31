const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../cuadritos/juego.js');
const S = require('../cuadritos/sala.js');

const pasar = (de, a) => S.recibir(a, JSON.parse(JSON.stringify(S.publico(de))));
function sala() {
  const a = S.crear({ codigo: 'ABCDEF', anfitrion: true, nombre: 'Ana', n: 7 });
  const b = S.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: 'Beto', n: 5 });
  pasar(b, a); pasar(a, b);
  return [a, b];
}
const turno = p => J.tablero(p.n, p.inicia, p.jugadas).turno;

test('partida completa y revancha, aunque se pierda el último mensaje', () => {
  const [a, b] = sala();
  assert.deepEqual([b.n, a.fase, b.fase, turno(a), turno(b)], [7, 'juego', 'juego', 0, 1]);
  assert.deepEqual([a.nombres[1], b.nombres[1]], ['Beto', 'Ana']);
  let ultimo;
  while (a.fase === 'juego' && b.fase === 'juego') {
    assert.equal(turno(a), 1 - turno(b));
    ultimo = turno(a) === 0 ? a : b;
    J.registrar(ultimo, J.jugarMaquina(7, ultimo.jugadas, 'normal'));
    if (ultimo.fase === 'juego') pasar(ultimo, ultimo === a ? b : a);
  }
  const otro = ultimo === a ? b : a;
  S.nuevaRonda(ultimo);
  if (turno(ultimo) === 0) J.registrar(ultimo, 0);
  pasar(ultimo, otro);
  assert.equal(otro.fase, 'fin');
  assert.deepEqual(otro.victorias, [...ultimo.victorias].reverse());
  S.nuevaRonda(otro);
  pasar(ultimo, otro);
  assert.deepEqual([turno(b) + turno(a), a.inicia, b.inicia], [1, 1, 0]);
});

test('ignora terceros, jugadas fuera de turno e inválidas', () => {
  const [a, b] = sala();
  assert.equal(S.esRival(a, S.publico(S.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: 'X', n: 7 }))), false);
  for (const m of [null, 5, {}, { tipo: 'estado' }]) assert.equal(S.recibir(a, m), false);
  S.recibir(a, { ...S.publico(b), jugadas: [4] });
  assert.equal(a.jugadas.length, 0, 'no es su turno');
  J.registrar(a, 10);
  S.recibir(a, { ...S.publico(b), jugadas: [10, 10] });
  S.recibir(a, { ...S.publico(b), jugadas: [11, 12] });
  S.recibir(a, { ...S.publico(b), jugadas: [10, 999] });
  assert.deepEqual(a.jugadas, [10]);
  S.recibir(a, { ...S.publico(b), jugadas: [10, 20, 30] });
  assert.deepEqual(a.jugadas, [10, 20], 'solo una, porque no cerró nada');
});
