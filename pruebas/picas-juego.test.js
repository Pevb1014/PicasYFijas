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

test('el resultado espera a que ambos completen la ronda', () => {
  const si = { fijas: 4 }, no = { fijas: 1 };
  assert.equal(J.resultado([[], []]), null);
  assert.equal(J.resultado([[si], []]), null);
  assert.equal(J.resultado([[si], [no]]), 0);
  assert.equal(J.resultado([[no], [si]]), 1);
  assert.equal(J.resultado([[si], [si]]), 'empate');
  assert.equal(J.resultado([[no], [no]]), null);
});

test('la máquina siempre acierta, y juega mejor en cada nivel', () => {
  const promedio = {};
  for (const nivel of ['facil', 'normal', 'dificil']) {
    let total = 0;
    const partidas = 60;
    for (let p = 0; p < partidas; p++) {
      const secreto = J.TODOS[(p * 83) % 5040], h = [];
      do {
        const intento = J.jugarMaquina(h, nivel);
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
      const intento = J.jugarMaquina(h, 'dificil');
      h.push({ intento, ...J.calificar('1234', intento) });
    }
    aciertos += h.at(-1).fijas === 4;
  }
  console.log('Acierta 1234 en 3 turnos:', aciertos / partidas);
  assert.ok(aciertos / partidas < 0.1);
});
