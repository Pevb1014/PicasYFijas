const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../batalla-naval/juego.js');
const S = require('../batalla-naval/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const FLOTA = '00h10h20h30h40h';
const nueva = secretos => ({ fase: 'juego', turno: 0, secretos, jugadas: [], ganadores: [], victorias: [0, 0] });

test('flotas válidas', () => {
  assert.ok(J.flotaValida(FLOTA));
  for (const mala of ['06h10h20h30h40h', '60v10h20h30h40h', '00h00v20h30h40h', '00h10h20h30h', '', null]) assert.ok(!J.flotaValida(mala));
  for (let i = 0; i < 300; i++) assert.ok(J.flotaValida(J.flotaAlAzar()));
  assert.equal(J.comoTexto(J.barcos(FLOTA)), FLOTA);
});

test('agua cambia el turno, tocado y hundido lo conservan', () => {
  const p = nueva([FLOTA, FLOTA]);
  J.registrar(p, 40);
  assert.deepEqual([p.jugadas[0].pistas[1], p.turno], [{ r: 'tocado' }, 0]);
  assert.ok(!J.intentoValido(p, 40) && !J.intentoValido(p, 100) && J.intentoValido(p, 41));
  J.registrar(p, 41);
  assert.deepEqual([p.jugadas[1].pistas[1], p.turno], [{ r: 'hundido', barco: [40, 41] }, 0]);
  J.registrar(p, 99);
  assert.equal(p.turno, 1);
});

test('cada nivel hunde la flota con menos disparos', () => {
  const promedio = {};
  for (const nivel of ['facil', 'normal', 'dificil']) {
    let total = 0;
    for (let k = 0; k < 60; k++) {
      const flota = J.flotaAlAzar(), lista = [];
      while (lista.filter(d => d.r === 'hundido').length < 5) {
        const previas = lista.map(d => d.celda), celda = J.jugarMaquina(lista, nivel);
        assert.ok(Number.isInteger(celda) && !previas.includes(celda));
        lista.push({ celda, ...J.responderDisparo(flota, previas, celda) });
      }
      total += lista.length;
    }
    promedio[nivel] = total / 60;
  }
  console.log('Disparos promedio:', promedio);
  assert.ok(promedio.facil > promedio.normal + 5 && promedio.normal > promedio.dificil + 5);
});

async function sala() {
  const ps = [true, false].map(anfitrion => S.crear({ codigo: 'ABCDEF', anfitrion, nombre: '', jugadores: 2 }));
  const r = red(S, ps, () => Math.random() < 0.3), flotas = [J.flotaAlAzar(), J.flotaAlAzar()];
  await S.elegirSecreto(ps[0], flotas[0]); await S.elegirSecreto(ps[1], flotas[1]);
  for (let i = 0; i < 100; i++) r.repartir(1);
  return { ps, r, flotas };
}
test('en línea: partida completa y flotas verificadas', async () => {
  const { ps, r, flotas } = await sala();
  for (let i = 0; i < 2000 && ps.some(p => p.fase === 'juego'); i++) {
    const p = ps.find(x => x.fase === 'juego' && x.turno === A.yo(x.sala) && (!x.jugadas.length || J.completa(x.jugadas.at(-1))));
    if (p) J.registrar(p, J.jugarMaquina(J.disparos(p, p.turno), 'dificil'));
    r.repartir(1);
  }
  for (let i = 0; i < 100; i++) r.repartir(1);
  assert.deepEqual(ps[0].jugadas, ps[1].jugadas);
  for (const p of ps) {
    await S.verificar(p);
    assert.deepEqual([p.fase, S.verificada(p), S.tramposos(p), p.secretos], ['fin', true, [], flotas]);
  }
  // Una respuesta cambiada se detecta.
  assert.ok(J.honesto(ps[0], 1, flotas[1]));
  ps[0].jugadas.find(g => g.autor === 0 && g.pistas[1].r === 'tocado').pistas[1] = { r: 'agua' };
  assert.ok(!J.honesto(ps[0], 1, flotas[1]));
});
test('rechaza un hundimiento inventado', async () => {
  const p = nueva([FLOTA, '']);
  J.registrar(p, 50);
  assert.ok(!J.pistaValida(p, p.jugadas[0], { r: 'hundido', barco: [50, 51] }));
  assert.ok(!J.pistaValida(p, p.jugadas[0], { r: 'otra' }) && J.pistaValida(p, p.jugadas[0], { r: 'agua' }));
});
