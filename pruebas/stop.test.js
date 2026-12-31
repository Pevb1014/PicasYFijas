const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../stop/juego.js');
const S = require('../stop/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const CATS = ['nombre', 'pais', 'animal'];
const crear = n => Array.from({ length: n }, (_, i) => S.crear({ codigo: 'ABCDEF', anfitrion: i === 0, nombre: `J${i}`, jugadores: i ? 2 : n,
  rondas: i ? 5 : 3, tiempo: i ? 60 : 120, categorias: i ? ['color', 'cosa', 'fruta'] : CATS }));

test('normaliza, compara y revisa la letra', () => {
  assert.equal(J.normalizar('  ÑANDÚ, Güero! '), 'ñandu guero');
  assert.ok(J.empiezaPor('Ávila', 'A') && J.empiezaPor('La Habana', 'H') && J.empiezaPor('La Habana', 'L') && !J.empiezaPor('Ñame', 'N'));
  assert.ok(J.vacia(' a ') && !J.vacia('Oso'));
  const usadas = [];
  for (let i = 0; i < 20; i++) usadas.push(J.nuevaLetra(usadas));
  assert.equal(new Set(usadas).size, 20);
});

test('puntos: única 100, repetida 50, y rechazo por mayoría de los demás', () => {
  const r = J.calificar('M', ['Mico', 'mico', 'Mapache', 'Perro', ''], [['mapache'], ['mapache', 'mico'], ['mico'], ['mico'], []]);
  assert.deepEqual(r.vacias, [4]);
  const [mico, mapache, perro] = r.grupos;
  assert.deepEqual([mico.autores, mico.contra, mico.jurado, mico.estado], [[0, 1], 2, 3, 'rechazada'], 'el voto de un autor no cuenta');
  assert.deepEqual([mapache.contra, mapache.jurado, mapache.puntos], [2, 4, 100], 'la mitad no basta');
  assert.deepEqual([perro.estado, perro.puntos], ['letra', 0]);
  assert.equal(J.calificar('M', ['Mico', 'mico'], [[], []]).grupos[0].puntos, 50);
  assert.equal(J.calificar('M', ['Mxx', 'Mico'], [[], ['mxx']]).grupos[0].puntos, 0, 'entre dos decide el rival');
});

for (const n of [2, 3, 8]) test(`partida de ${n} con mensajes perdidos, y revancha`, () => {
  const ps = crear(n), r = red(S, ps, () => Math.random() < 0.4);
  const hasta = fases => { for (let i = 0; !ps.every(p => fases.includes(p.fase)); i++) { assert.ok(i < 200, `${ps.map(p => p.fase)}`); r.repartir(1); } };
  hasta(['inicio']);
  ps.sort((x, y) => A.yo(x.sala) - A.yo(y.sala)); // los asientos van por orden de llegada
  assert.ok(ps.every(p => p.rondas === 3 && p.tiempo === 120 && p.categorias.join() === CATS.join()));
  for (let ronda = 1; ronda <= 6; ronda++) {
    // Uno pide la siguiente antes de que los demás vean el resultado.
    for (const p of ps) { S.nuevaRonda(p); r.repartir(1); }
    hasta(['escribir']);
    const letra = ps[0].letras[ronda - 1];
    ps.forEach((p, j) => { p.escrito = [`${letra}aa`, `${letra}${'abcdefgh'[j]}b`, j ? '' : 'Ñu']; });
    S.cerrar(ps[n - 1], true);
    hasta(['votar']);
    assert.ok(ps.every(p => p.actas[ronda].stop[n - 1]));
    ps.forEach((p, j) => { if (j) p.rechazo = [`pais:${J.normalizar(`${letra}ab`)}`]; S.votar(p); });
    hasta([ronda % 3 ? 'resultado' : 'fin']);
    for (const p of ps) {
      const { total, ronda: esta } = S.puntos(p);
      assert.deepEqual(esta, ps.map((_, j) => j ? 150 : 50));
      assert.deepEqual(total, esta.map(x => x * ((ronda - 1) % 3 + 1)));
    }
  }
  assert.equal(new Set(ps[0].letras.slice(0, 3)).size, 3);
  assert.deepEqual(ps[1].victorias, ps[0].victorias);
  assert.deepEqual(ps[1].victorias, n === 2 ? [0, 2] : Array(n).fill(0));
});

test('la sala puede seguir sin quien se fue', () => {
  const ps = crear(3);
  let ido = false;
  const r = red(S, ps, de => ido && de === 2);
  r.repartir();
  ps.forEach(S.nuevaRonda);
  r.repartir();
  ido = true;
  ps.forEach(p => { p.escrito = p.categorias.map(() => p.letras + 'oa'); });
  S.cerrar(ps[0], true);
  r.repartir();
  assert.deepEqual(ps.slice(0, 2).map(p => [p.fase, S.pendientes(p)]), [['cerrada', [2]], ['cerrada', [2]]]);
  S.seguirSin(ps[1], 2);
  assert.deepEqual(ps[1].sala.fuera, {}, 'solo decide el anfitrión');
  S.seguirSin(ps[0], 2);
  r.repartir();
  ps.slice(0, 2).forEach(S.votar);
  r.repartir();
  for (const p of ps.slice(0, 2)) assert.deepEqual([p.fase, S.puntos(p).ronda], ['resultado', [150, 150, 0]]);
  assert.ok(S.estoyFuera(ps[2]));
  ps.slice(0, 2).forEach(S.nuevaRonda);
  r.repartir();
  assert.deepEqual(ps.slice(0, 2).map(p => p.fase), ['escribir', 'escribir']);
});

test('ignora mensajes inválidos y hojas cambiadas', () => {
  const [a, b] = crear(2), r = red(S, [a, b]);
  r.repartir();
  for (const m of [null, 5, {}, { ...S.publico(b), hojas: [{ ronda: 1, respuestas: [1], votos: null }] }]) assert.equal(S.presentar(a, m), false);
  assert.equal(S.presentar(b, { ...S.publico(a), categorias: ['toString', 'pais', 'cosa'] }), false);
  [a, b].forEach(S.nuevaRonda);
  r.repartir();
  b.escrito = ['uno', 'dos', 'tres'];
  S.cerrar(b, true);
  r.repartir();
  b.actas[1].respuestas[1] = ['x1', 'x2', 'x3'];
  r.repartir();
  assert.deepEqual(a.actas[1].respuestas[1], ['uno', 'dos', 'tres']);
});

test('repertorio: ayuda a votar y sugiere palabras', () => {
  assert.ok(J.enRepertorio('animal', J.normalizar('Chigüiro')) && J.enRepertorio('ciudad', 'habana') && !J.enRepertorio('color', 'mesuro') && !J.enRepertorio('marca', 'x'));
  for (const c of ['nombre', 'apellido', 'ciudad', 'pais', 'animal', 'cosa', 'comida', 'profesion']) for (const l of 'ABCELMPS') {
    const x = J.ejemplo(c, l, [], 3);
    if (x) assert.ok(J.empiezaPor(x, l), x);
  }
  assert.equal(J.ejemplo('animal', 'M', [], 1), J.ejemplo('animal', 'M', [], 1));
  assert.notEqual(J.ejemplo('fruta', 'K', ['kiwi'], 0), 'kiwi');
});
