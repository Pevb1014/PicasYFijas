const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../picas-y-fijas/juego.js');

test('hay 5040 números y todos son válidos', () => {
  assert.equal(J.TODOS.length, 5040);
  assert.ok(J.TODOS.every(J.esValido));
});

test('valida cuatro dígitos diferentes', () => {
  assert.ok(J.esValido('0123'));
  for (const malo of ['1123', '123', '12345', '12a4', '', null, 1234]) assert.ok(!J.esValido(malo));
});

test('califica picas y fijas', () => {
  const casos = [['5281', '5831', 2, 1], ['1234', '1234', 4, 0], ['1234', '4321', 0, 4],
    ['1234', '5678', 0, 0], ['0123', '0132', 2, 2]];
  for (const [s, i, fijas, picas] of casos) assert.deepEqual(J.calificar(s, i), { fijas, picas });
});

const partida = secretos => ({ fase: 'juego', turno: 0, secretos, jugadas: [], ganadores: [], victorias: secretos.map(() => 0) });

test('entre dos: la partida espera a que ambos completen la ronda', () => {
  let p = partida(['1234', '5678']);
  J.registrar(p, '5678');
  assert.deepEqual([p.fase, p.turno], ['juego', 1]);
  J.registrar(p, '1243');
  assert.deepEqual([p.fase, p.ganadores, p.victorias], ['fin', [0], [1, 0]]);
  p = partida(['1234', '5678']);
  J.registrar(p, '5678'); J.registrar(p, '1234');
  assert.deepEqual([p.ganadores, p.victorias], [[0, 1], [0, 0]]);
});

test('entre tres: cada intento se prueba contra ambos rivales y hay que descubrir a los dos', () => {
  const p = partida(['1234', '5678', '9012']);
  J.registrar(p, '5612');
  assert.deepEqual(p.jugadas[0].pistas, [null, { fijas: 2, picas: 0 }, { fijas: 2, picas: 0 }]);
  J.registrar(p, '1234'); J.registrar(p, '0987');
  assert.ok(J.descubrio(p, 1, 0) && !J.descubrioTodos(p, 1));
  J.registrar(p, '5678'); J.registrar(p, '9012');
  assert.equal(p.fase, 'juego', 'el jugador 1 ya descubrió a todos, pero falta completar la ronda');
  J.registrar(p, '4567');
  assert.deepEqual([p.fase, p.ganadores], ['fin', [1]]);
});

test('una jugada espera las respuestas de todos', () => {
  const p = partida(['1234', '', '']);
  J.registrar(p, '5678');
  J.responder(p, 2, { fijas: 0, picas: 1 });
  assert.equal(p.turno, 0);
  J.responder(p, 1, { fijas: 1, picas: 1 });
  assert.equal(p.turno, 1);
});

test('entre tres, las máquinas terminan la partida y no repiten', () => {
  const ganadas = [0, 0, 0], niveles = ['facil', 'normal', 'dificil'];
  let rondas = 0;
  for (let k = 0; k < 30; k++) {
    const p = partida([0, 1, 2].map(() => J.alAzar()));
    p.turno = k % 3;
    while (p.fase === 'juego') {
      const usados = J.propias(p, p.turno).map(g => g.intento);
      const intento = J.jugarMaquina(J.pistasPara(p, p.turno), niveles[p.turno], usados);
      assert.ok(J.esValido(intento) && !usados.includes(intento));
      J.registrar(p, intento);
    }
    rondas += p.jugadas.length / 3;
    p.ganadores.forEach(g => ganadas[g]++);
  }
  console.log('Entre tres, ganadas fácil/normal/difícil:', ganadas, 'turnos promedio:', rondas / 30);
  assert.ok(ganadas[0] < ganadas[2]);
});

test('la máquina siempre acierta, y juega mejor en cada nivel', () => {
  const promedio = {};
  for (const nivel of ['facil', 'normal', 'dificil']) {
    let total = 0;
    const partidas = 60;
    for (let p = 0; p < partidas; p++) {
      const secreto = J.TODOS[(p * 83) % 5040], h = [];
      do {
        const intento = J.jugarMaquina([h], nivel, h.map(x => x.intento));
        assert.ok(J.esValido(intento));
        assert.ok(!h.some(x => x.intento === intento), 'no repite');
        h.push({ intento, ...J.calificar(secreto, intento) });
        assert.ok(h.length < 400);
      } while (h.at(-1).fijas < 4);
      total += h.length;
    }
    promedio[nivel] = total / partidas;
  }
  console.log('Intentos promedio:', promedio);
  assert.ok(promedio.facil > promedio.normal + 1);
  assert.ok(promedio.dificil < 6.5);
});

test('en difícil no favorece los números bajos', () => {
  let aciertos = 0;
  const partidas = 400;
  for (let p = 0; p < partidas; p++) {
    const h = [];
    for (let i = 0; i < 3 && h.at(-1)?.fijas !== 4; i++) {
      const intento = J.jugarMaquina([h], 'dificil');
      h.push({ intento, ...J.calificar('1234', intento) });
    }
    aciertos += h.at(-1).fijas === 4;
  }
  console.log('Acierta 1234 en 3 turnos:', aciertos / partidas);
  assert.ok(aciertos / partidas < 0.1);
});
