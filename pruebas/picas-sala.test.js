const test = require('node:test');
const assert = require('node:assert/strict');
const Juego = require('../picas-y-fijas/juego.js');
const C = require('../comun/codigos.js');
const S = require('../picas-y-fijas/sala.js');

const pasar = (de, a) => S.recibir(a, JSON.parse(JSON.stringify(S.publico(de))));
const intercambiar = (a, b) => { for (let i = 0; i < 4; i++) { pasar(a, b); pasar(b, a); } };

async function sala(secretoA = '1234', secretoB = '5678') {
  const a = S.crear({ codigo: 'ABCDEF', anfitrion: true, nombre: 'Ana' });
  const b = S.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: 'Beto' });
  await S.elegirSecreto(a, secretoA);
  await S.elegirSecreto(b, secretoB);
  intercambiar(a, b);
  return [a, b];
}

test('partida completa, verificación y revancha', async () => {
  const [a, b] = await sala();
  assert.deepEqual([a.fase, b.fase, a.turno, b.turno], ['juego', 'juego', 0, 1]);
  assert.deepEqual([a.nombres[1], b.nombres[1]], ['Beto', 'Ana']);
  assert.ok(!JSON.stringify(S.publico(b)).includes('5678'), 'el secreto no viaja durante el juego');
  a.sala.pendiente = '5687'; intercambiar(a, b);
  assert.deepEqual(a.historiales[0], [{ intento: '5687', fijas: 2, picas: 2 }]);
  b.sala.pendiente = '4321'; intercambiar(a, b);
  a.sala.pendiente = '5678'; intercambiar(a, b);
  assert.equal(a.fase, 'juego', 'falta el último turno');
  b.sala.pendiente = '1243'; intercambiar(a, b);
  assert.deepEqual([a.fase, a.ganador, b.ganador], ['fin', 0, 1]);

  // A pide la revancha antes de que B reciba el número revelado.
  await S.verificar(a);
  assert.deepEqual([a.sala.verificacion, a.secretos[1]], ['ok', '5678']);
  b.sala.porVerificar = null;
  S.nuevaRonda(a);
  pasar(a, b);
  await S.verificar(b);
  assert.deepEqual([b.sala.verificacion, b.secretos[1]], ['ok', '1234']);
  S.nuevaRonda(b);
  await S.elegirSecreto(a, '9876'); await S.elegirSecreto(b, '0123');
  intercambiar(a, b);
  assert.deepEqual([a.turno, b.turno, a.victorias], [1, 0, [1, 0]]);
});

test('detecta pistas falsas', async () => {
  const [a, b] = await sala();
  a.sala.pendiente = '5678';
  pasar(a, b);
  const falso = S.publico(b);
  falso.pistas[0] = { fijas: 0, picas: 0 };
  S.recibir(a, falso);
  b.sala.pendiente = '1234';
  pasar(b, a);
  assert.equal(a.fase, 'fin');
  S.recibir(a, { ...S.publico(b), revelado: { ronda: 1, secreto: '5678', sal: b.sala.sal } });
  await S.verificar(a);
  assert.equal(a.sala.verificacion, 'trampa');
});

test('ignora a terceros, mensajes inválidos y jugadas fuera de turno', async () => {
  const [a, b] = await sala();
  const tercero = S.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: 'X' });
  assert.equal(S.esRival(a, S.publico(tercero)), false);
  for (const m of [null, 5, {}, { tipo: 'estado' }]) assert.equal(S.recibir(a, m), false);
  S.recibir(a, { ...S.publico(b), intentos: ['1234'] });
  assert.equal(a.historiales[1].length, 0, 'no es su turno');
  S.recibir(a, { ...S.publico(b), compromiso: 'f'.repeat(64) });
  assert.equal(a.sala.compromisoRival, b.sala.compromiso, 'el compromiso no se puede cambiar');
});

test('códigos de sala', () => {
  assert.ok(C.valido(C.nuevo()));
  assert.equal(C.limpiar(' ab-cd23 '), 'ABCD23');
  assert.ok(!C.valido('ABC'));
});
