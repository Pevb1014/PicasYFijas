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
        const previas = lista.map(d => d.celda), celda = J.jugarMaquina([lista], nivel);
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

async function sala(n) {
  const ps = Array.from({ length: n }, (_, i) => S.crear({ codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: i ? 2 : n }));
  const r = red(S, ps, () => Math.random() < 0.3), flotas = ps.map(() => J.flotaAlAzar());
  for (let i = 0; i < 40; i++) r.repartir(1);
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  for (const [i, p] of ps.entries()) await S.elegirSecreto(p, flotas[i]);
  for (let i = 0; i < 100; i++) r.repartir(1);
  return { ps, r, flotas };
}
for (const n of [2, 3]) test(`en línea entre ${n}: partida completa y flotas verificadas`, async () => {
  const { ps, r, flotas } = await sala(n);
  for (let i = 0; i < 2000 && ps.some(p => p.fase === 'juego'); i++) {
    const p = ps.find(x => x.fase === 'juego' && x.turno === A.yo(x.sala) && (!x.jugadas.length || J.completa(x.jugadas.at(-1))));
    if (p) J.registrar(p, J.jugarMaquina(J.maresDe(p, p.turno), 'dificil'));
    r.repartir(1);
  }
  for (let i = 0; i < 100; i++) r.repartir(1);
  for (const p of ps) assert.deepEqual(p.jugadas, ps[0].jugadas);
  for (const p of ps) {
    await S.verificar(p);
    assert.deepEqual([p.fase, S.verificada(p), S.tramposos(p), p.secretos], ['fin', true, [], flotas]);
  }
  // Una respuesta cambiada se detecta.
  assert.ok(J.honesto(ps[0], 1, flotas[1]));
  ps[0].jugadas.find(g => g.pistas[1]?.r === 'tocado').pistas[1] = { r: 'agua' };
  assert.ok(!J.honesto(ps[0], 1, flotas[1]));
});
test('rechaza un hundimiento inventado', async () => {
  const p = nueva([FLOTA, '']);
  J.registrar(p, 50);
  assert.ok(!J.pistaValida(p, p.jugadas[0], { r: 'hundido', barco: [50, 51] }, 1));
  assert.ok(!J.pistaValida(p, p.jugadas[0], { r: 'otra' }, 1) && J.pistaValida(p, p.jugadas[0], { r: 'agua' }, 1) && !J.pistaValida(p, p.jugadas[0], { r: 'agua' }, 0));
});

test('entre tres: un disparo cae en los dos mares, uno por turno, y gana el último a flote', () => {
  const OTRA = '99v'.replace('99v', '00v') + '01v02v03v04v'; // cinco barcos verticales desde la fila 0
  const p = { ...nueva([FLOTA, FLOTA, OTRA]), victorias: [0, 0, 0] };
  assert.ok(J.flotaValida(OTRA));
  J.registrar(p, 4);
  assert.deepEqual([p.jugadas[0].contra, p.jugadas[0].pistas.map(x => x?.r), p.turno], [[1, 2], [undefined, 'tocado', 'tocado'], 1]);
  J.registrar(p, 4);
  assert.deepEqual(p.jugadas[1].contra, [0], 'al tercero ya le cayó ahí');
  assert.ok(!J.intentoValido({ ...p, turno: 0 }, 4) && !J.intentoValido(p, 4), 'a nadie más le puede caer');
  // Se hunde la flota del 1: deja de jugar y de recibir disparos.
  const q = { ...nueva([FLOTA, FLOTA, OTRA]), victorias: [0, 0, 0] };
  const suyas = J.barcos(FLOTA).flatMap(b => b.celdas), agua = [];
  while (J.aFlote(q, 1)) {
    if (q.turno === 1) { J.registrar(q, [...Array(100).keys()].reverse().find(c => J.intentoValido(q, c))); agua.push(1); continue; }
    J.registrar(q, suyas.find(c => J.intentoValido(q, c) && J.alcanza(q, q.turno, c).includes(1)) ?? [...Array(100).keys()].find(c => J.intentoValido(q, c)));
  }
  assert.equal(q.fase, 'juego');
  const antes = q.jugadas.length;
  while (q.fase === 'juego') {
    assert.notEqual(q.turno, 1);
    J.registrar(q, J.jugarMaquina(J.maresDe(q, q.turno), 'normal'));
    assert.ok(!q.jugadas.at(-1).contra.includes(1));
  }
  assert.ok(q.jugadas.length > antes && q.ganadores.length === 1 && J.aFlote(q, q.ganadores[0]));
});
