const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../picas-y-fijas/juego.js');
const S = require('../picas-y-fijas/sala.js');
const A = require('../comun/asientos.js');
const C = require('../comun/codigos.js');
const red = require('./red.js');

// Aquí empieza siempre el primer asiento; el sorteo se prueba en quien-empieza.test.js.
require('../comun/asientos.js').sortear = () => 0;

const SECRETOS = ['1234', '5678', '9012'];
const crear = n => Array.from({ length: n }, (_, i) =>
  S.crear({ codigo: 'ABCDEF', anfitrion: i === 0, nombre: `J${i}`, jugadores: i ? 2 : n }));
async function sala(n) {
  const ps = crear(n), r = red(S, ps);
  // El último elige su número antes de entrar a la sala.
  await S.elegirSecreto(ps[n - 1], SECRETOS[n - 1]);
  r.repartir();
  for (let i = 0; i < n - 1; i++) await S.elegirSecreto(ps[i], SECRETOS[i]);
  r.repartir();
  return [ps, r];
}
const decir = (ps, r, intento) => {
  const p = ps.find(x => x.turno === A.yo(x.sala));
  J.registrar(p, intento);
  r.repartir();
};

for (const n of [2, 3]) test(`partida de ${n}, verificación y revancha`, async () => {
  const [ps, r] = await sala(n);
  assert.ok(ps.every(p => p.fase === 'juego' && p.turno === 0 && p.jugadores === n));
  for (const [i, p] of ps.entries()) assert.ok(!JSON.stringify(S.publico(p)).includes(SECRETOS[i]), 'el secreto no viaja durante el juego');
  const guion = n === 2 ? ['5687', '4321', '5678', '1243'] : ['5678', '4321', '0987', '9012', '1243', '4567'];
  for (const g of guion) decir(ps, r, g);
  for (const p of ps) {
    assert.deepEqual([p.fase, p.ganadores, p.jugadas], ['fin', [0], ps[0].jugadas]);
    assert.ok(p.jugadas.every(J.completa));
  }
  // El primero pide la revancha antes de que los demás verifiquen.
  assert.ok(!S.verificada(ps[0]));
  await S.verificar(ps[0]);
  assert.ok(S.verificada(ps[0]) && !S.tramposos(ps[0]).length);
  assert.deepEqual(ps[0].secretos, SECRETOS.slice(0, n));
  for (const p of ps.slice(1)) p.sala.revelados = {};
  for (const u of r.ultimos.slice(1)) for (const k in u) delete u[k];
  S.nuevaRonda(ps[0]);
  r.repartir();
  for (const p of ps.slice(1)) { await S.verificar(p); assert.ok(S.verificada(p)); assert.deepEqual(S.tramposos(p), []); S.nuevaRonda(p); }
  for (const p of ps) await S.elegirSecreto(p, '0123');
  r.repartir();
  assert.ok(ps.every(p => p.fase === 'juego' && p.turno === 1 && p.victorias[0] === 1));
});

test('detecta a quien da pistas falsas', async () => {
  const [ps, r] = await sala(3);
  J.registrar(ps[0], '5678');
  r.repartir(1);
  for (const p of ps) { const g = p.jugadas[0]; if (g.pistas[1]) g.pistas[1] = { fijas: 0, picas: 0 }; }
  r.repartir();
  for (const g of ['1234', '1243', '3456', '9012', '7890']) decir(ps, r, g);
  assert.equal(ps[0].fase, 'fin');
  await S.verificar(ps[0]);
  assert.deepEqual(S.tramposos(ps[0]), ['J1']);
});

test('ignora terceros y mensajes inválidos, y el compromiso no cambia', async () => {
  const [[a, b]] = await sala(2);
  const intruso = S.crear({ codigo: 'ABCDEF', anfitrion: false, nombre: 'X', jugadores: 2 });
  for (const m of [null, 5, {}, { tipo: 'estado' }, S.publico(intruso)]) assert.equal(S.presentar(a, m), false);
  const m = { ...S.publico(b), compromiso: 'f'.repeat(64), intentos: ['1234'] };
  S.presentar(a, m);
  S.avanzar(a, { [m.clave]: m });
  assert.equal(a.jugadas.length, 0, 'no es su turno');
  assert.equal(a.sala.compromisos[m.clave], b.sala.compromiso);
});

test('códigos de sala', () => {
  assert.ok(C.valido(C.nuevo()));
  assert.equal(C.limpiar(' ab-cd23 '), 'ABCD23');
  assert.ok(!C.valido('ABC'));
});
