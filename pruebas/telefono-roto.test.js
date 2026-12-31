const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../telefono-roto/juego.js');
const S = require('../telefono-roto/sala.js');
const Frases = require('../telefono-roto/frases.js');
const Codec = require('../telefono-roto/codec.js');
const { plan } = require('../telefono-roto/distorsion.js');
const Entregas = require('../telefono-roto/entregas.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const nueva = (jugadores = 3, modo = 'linea', anterior = null) => J.crearMesa({ opciones: { dificultad: 'normal' }, jugadores, modo, anterior }, 0);
const empezar = (...a) => { const m = nueva(...a); J.latir(m, 4000); return m; };
const hacer = (m, a, j = J.actor(m)) => J.accion(m, j, { marca: m.marca, turno: m.turno, ...a }, 10000);
const grabado = { t: 'grabado', largo: 9000, dura: 3 };
const turno = m => { if (m.fase === 'escuchar') { assert.ok(hacer(m, { t: 'oyendo' }) && hacer(m, { t: 'oido' })); J.latir(m, 1e9); } assert.ok(hacer(m, grabado)); };

test('frases distintas y de largo razonable', () => {
  assert.equal(new Set(Frases).size, Frases.length);
  assert.ok(Frases.length >= 80);
  for (const f of Frases) assert.ok(f.split(' ').length >= 6 && f.split(' ').length <= 14 && f.length <= 70, f);
});

test('la cadena pasa por todos y se escucha una sola vez', () => {
  const m = empezar();
  assert.deepEqual([m.fase, m.fuente, J.leeFrase(m, m.orden[0]), J.leeFrase(m, m.orden[1])], ['grabar', -1, true, false]);
  assert.ok(!hacer(m, grabado, m.orden[1]) && !hacer(m, { ...grabado, dura: 60 }) && !hacer(m, { ...grabado, largo: 1e9 }));
  turno(m);
  assert.equal(m.fase, 'escuchar');
  assert.ok(!hacer(m, grabado), 'antes de grabar hay que oír');
  assert.ok(hacer(m, { t: 'oyendo' }) && !hacer(m, { t: 'oyendo' }));
  assert.ok(hacer(m, { t: 'oido' }) && !hacer(m, { t: 'oyendo' }));
  assert.equal(m.fase, 'pensar');
  J.latir(m, 1e9);
  assert.ok(!hacer(m, { t: 'oyendo' }), 'ya no se repite');
  turno(m); turno(m);
  assert.deepEqual([m.fase, m.tramos.map(t => t.j), m.tramos.map(t => t.oyeron)], ['fin', m.orden, [[m.orden[1]], [m.orden[2]], []]]);
});

test('la frase no se publica hasta el final y solo oye quien tiene el turno', () => {
  const m = empezar();
  assert.equal(J.visible(m).frase, '');
  turno(m);
  const { id } = m.tramos[0], quienes = () => [0, 1, 2].filter(j => J.puedeOir(m, id, j));
  assert.deepEqual(quienes(), [m.orden[1]]);
  hacer(m, { t: 'oyendo' }); hacer(m, { t: 'oido' });
  assert.deepEqual(quienes(), []);
  J.latir(m, 1e9); turno(m);
  assert.deepEqual(quienes(), [], 'el tercero no puede oír al primero');
  turno(m);
  assert.deepEqual([quienes(), J.visible(m).frase], [[0, 1, 2], m.frase]);
});

test('abandonos: se salta a quien no responde y nadie queda sin qué oír', () => {
  const m = empezar(4);
  J.latir(m, m.limite); // el primero no grabó
  assert.deepEqual([m.fase, m.fuente, m.saltados.length], ['grabar', -1, 1], 'el siguiente lee la frase');
  turno(m);
  J.latir(m, m.limite); // el tercero no escuchó
  assert.deepEqual([m.fase, m.fuente], ['escuchar', 0]);
  assert.ok(hacer(m, { t: 'perdido' }), 'la grabación no llegó');
  assert.deepEqual([m.fase, m.fuente, m.tramos[0].perdido], ['grabar', -1, true]);
  assert.ok(hacer(m, { t: 'saltar' }));
  assert.equal(m.fase, 'fin');
  const local = empezar(3, 'local');
  assert.equal(local.limite, 0, 'pasándose el dispositivo no hay afán');
});

test('otra ronda: otro orden y otra frase', () => {
  let m = nueva(3);
  const vistas = new Set([m.frase]);
  for (let i = 1; i < Frases.length; i++) {
    const n = nueva(3, 'linea', m);
    assert.notEqual(n.orden[0], m.orden[0]);
    assert.deepEqual([...n.orden].sort(), [0, 1, 2]);
    vistas.add(n.frase);
    m = n;
  }
  assert.equal(vistas.size, Frases.length);
  assert.ok(nueva(3, 'linea', m).frase);
});

test('codec: la voz sobrevive a la compresión', () => {
  const voz = Float32Array.from({ length: 32000 }, (_, i) => 0.4 * Math.sin(i * 0.12) * (1 + Math.sin(i / 900)) / 2 + 0.2 * Math.sin(i * 0.5));
  const datos = Codec.comprimir(voz), vuelta = Codec.descomprimir(Codec.deTexto(Codec.aTexto(datos)));
  assert.equal(datos.length, 16000);
  let senal = 0, error = 0;
  voz.forEach((x, i) => { senal += x * x; error += (x - vuelta[i]) ** 2; });
  assert.ok(10 * Math.log10(senal / error) > 20);
});

test('preparar: quita silencios, empareja el volumen, corta en el tope y descarta lo mudo', () => {
  const f = 48000, voz = Float32Array.from({ length: f * 4 }, (_, i) => i > f && i < 2 * f ? 0.05 * Math.sin(i * 0.05) : 0.0002 * Math.sin(i));
  const lista = Codec.preparar(voz, f, 10), pico = Math.max(...lista.map(Math.abs));
  assert.ok(lista.length / 16000 > 1 && lista.length / 16000 < 1.5, String(lista.length));
  assert.ok(pico > 0.8 && pico <= 0.86);
  assert.equal(Codec.preparar(new Float32Array(f), f, 10), null);
  assert.equal(Codec.preparar(Float32Array.from({ length: f * 15 }, (_, i) => Math.sin(i * 0.05)), f, 10).length, 160000);
});

test('efectos: repetibles, variados y dentro de lo entendible', () => {
  for (const nivel of J.DIFICULTADES) {
    const vistos = new Set();
    for (let s = 0; s < 300; s++) {
      const p = plan(nivel, s, 5);
      assert.deepEqual(p, plan(nivel, s, 5));
      vistos.add(p.efectos.join());
      assert.ok(p.velocidad >= 0.72 && p.velocidad <= 1.4 && p.ruido <= 0.035 && p.agudos >= 800 && p.graves <= 600);
      // Más allá de esto ya no se reconoce ninguna palabra; en los tres niveles debe costar.
      assert.ok(p.trozo >= 0.03 && p.trozo <= 0.065 && p.murmullo >= 0.2 && p.murmullo <= 0.5);
      assert.ok(p.cortes.reduce((x, c) => x + c.d, 0) < 5 / p.velocidad * 0.3, 'los cortes tapan menos de un tercio');
      if (nivel !== 'normal') assert.equal(p.cortes.length > 0, nivel === 'caotico');
    }
    assert.ok(vistos.size >= 2, nivel);
  }
});

test('entregas: llega aunque se pierdan partes, y solo a quien puede', () => {
  let reloj = 0;
  const texto = Codec.aTexto(Uint8Array.from({ length: 40000 }, (_, i) => i * 7 % 256)), buzon = [];
  const crear = (clave, puedeDar) => Entregas({ ahora: () => reloj, puedeDar, enviarA: (a, m) => buzon.push([a, { ...m, clave }]), emitir: m => buzon.push(['*', { ...m, clave }]) });
  const e = { a: crear('a', (id, k) => k === 'b'), b: crear('b', () => false), c: crear('c', () => false) };
  const pasar = pierde => { for (const [a, m] of buzon.splice(0)) if (Math.random() >= pierde) for (const k of a === '*' ? ['a', 'b', 'c'] : [a]) if (k !== m.clave) e[k].recibir(JSON.parse(JSON.stringify(m))); };
  e.a.poner('r-0', texto);
  for (let i = 0; i < 400; i++) {
    reloj += 250;
    e.b.querer('r-0', texto.length, ['a']); e.c.querer('r-0', texto.length, ['a', 'b']);
    pasar(0.4);
    for (let k = 0; k < 4; k++) for (const x of Object.values(e)) x.latir();
  }
  assert.equal(e.b.leer('r-0'), texto);
  assert.equal(e.c.leer('r-0'), null, 'a quien no le toca, no le llega');
  e.a.repartir('r-0'); // al final se reparte a todos
  for (let k = 0; k < 20; k++) { e.a.latir(); pasar(0); }
  assert.equal(e.c.leer('r-0'), texto);
  e.c.borrar('otra');
  assert.equal(e.c.leer('r-0'), null);
});

test('en línea: ronda completa con mensajes perdidos', () => {
  const ps = [0, 1, 2, 3].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 4, opciones: { dificultad: 'caotico' } }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  const vence = () => { ps[0].mesa.limite = 1; S.latir(ps[0]); repartir(); };
  vence();
  for (let k = 0; k < 4; k++) {
    const p = ps.find(x => S.yo(x) === J.actor(S.ver(x))), h = a => { const m = S.ver(p); S.hacer(p, { ...a, marca: m.marca, turno: m.turno }); repartir(); };
    for (const x of ps) assert.equal(S.ver(x).frase, '', 'la frase no viaja en la mesa');
    if (k) { h({ t: 'oyendo' }); h({ t: 'oido' }); vence(); }
    h(grabado);
  }
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.tramos.length, S.ver(p).frase], ['fin', 4, ps[0].mesa.frase]);
  S.revancha(ps[0]); repartir();
  assert.ok(ps.every(p => p.mesa.ronda === 2 && p.mesa.fase === 'previa'));
});
