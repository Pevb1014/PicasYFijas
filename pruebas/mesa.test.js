// Ahorcado, Sopa de letras y Dibuja y adivina: reglas y partidas con mensajes perdidos.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../comun/palabras.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');
const de = juego => [require(`../${juego}/juego.js`), require(`../${juego}/sala.js`)];

// Aquí empieza siempre el primer asiento; el sorteo se prueba en quien-empieza.test.js.
require('../comun/asientos.js').sortear = () => 0;
const [H, SH] = de('ahorcado'), [L, SL] = de('sopa'), [D, SD] = de('dibuja');

const sala = (S, n, opciones, otras) => {
  const ps = Array.from({ length: n }, (_, i) => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: i === 0, nombre: `J${i}`, jugadores: i ? 2 : n, opciones: i ? otras : opciones }));
  const r = red(S, ps, () => Math.random() < 0.4);
  for (let i = 0; i < 100; i++) r.repartir(1);
  ps.sort((x, y) => A.yo(x.sala) - A.yo(y.sala));
  return [ps, () => { for (let i = 0; i < 40; i++) r.repartir(1); }];
};

test('palabras: sin repetir en un tema y con letras válidas', () => {
  assert.equal(P.clave(' Ñandú, güero '), 'ÑANDU GUERO');
  for (const t of P.temas) {
    assert.equal(new Set(P.lista(t)).size, P.lista(t).length, t);
    for (const x of P.lista(t)) assert.equal(H.problema(x), '', x);
  }
});

test('ahorcado: letras, fallos, puntos y rotación de quien pone', () => {
  const m = H.crearMesa({ opciones: { pone: 'turnos', vueltas: 1 }, jugadores: 3, modo: 'linea' }, 0);
  H.latir(m, 6000);
  assert.deepEqual([m.fase, m.autor], ['poner', 0]);
  assert.ok(!H.accion(m, 1, { t: 'poner', palabra: 'hola' }, 0) && !H.accion(m, 0, { t: 'poner', palabra: 'a1' }, 0) && !H.accion(m, 0, { t: 'poner' }, 0));
  assert.ok(H.accion(m, 0, { t: 'poner', palabra: 'Señal', pista: 'x' }, 0));
  assert.equal(H.visible(m).palabra, '');
  for (const mala of ['', 'AB', 5, null, 'á']) assert.ok(!H.accion(m, 1, { t: 'letra', letra: mala }, 0));
  assert.ok(!H.accion(m, 0, { t: 'letra', letra: 'S' }, 0), 'quien la puso no adivina');
  for (const l of 'XSEÑ') assert.ok(H.accion(m, 1, { t: 'letra', letra: l }, 0));
  assert.ok(!H.accion(m, 1, { t: 'letra', letra: 'X' }, 0), 'repetida');
  assert.equal(H.visible(m).tableros[1].vista, 'SEÑ__');
  for (const l of 'AL') H.accion(m, 1, { t: 'letra', letra: l }, 0);
  for (const l of 'BCDFGH') H.accion(m, 2, { t: 'letra', letra: l }, 0);
  assert.deepEqual([m.fase, m.puntos, m.palabra], ['resultado', [30, 110, 0], 'Señal']);
  H.latir(m, 1e6);
  assert.equal(m.autor, 1);
  H.latir(m, 2e6);
  assert.deepEqual([m.fase, m.autor], ['adivinar', -1], 'si no la pone a tiempo, la saca el juego');
});

test('ahorcado en multijugador local: adivinan juntos', () => {
  const m = H.crearMesa({ opciones: { pone: 'turnos', vueltas: 1 }, jugadores: 3, modo: 'local' }, 0);
  H.accion(m, 0, { t: 'poner', palabra: 'oso' }, 0);
  for (const l of 'XOS') H.accion(m, -1, { t: 'letra', letra: l }, 0);
  assert.deepEqual([m.fase, m.puntos], ['resultado', [0, 90, 90]]);
  assert.ok(H.accion(m, -1, { t: 'seguir' }, 0) && m.fase === 'poner');
});

test('ahorcado: cada nivel de la máquina adivina más', () => {
  const salva = {};
  for (const nivel of ['facil', 'normal', 'dificil']) {
    salva[nivel] = 0;
    for (let k = 0; k < 150; k++) {
      const m = H.crearMesa({ opciones: { pone: 'juego', vueltas: 1 }, jugadores: 2, modo: 'maquina' }, 0);
      while (m.tableros[1].estado === 'juega') assert.ok(H.accion(m, 1, H.jugarMaquina(m, 1, nivel), 0));
      salva[nivel] += m.tableros[1].estado === 'salvo';
    }
  }
  console.log('Palabras adivinadas de 150:', salva);
  assert.ok(salva.facil < salva.normal && salva.normal < salva.dificil);
});

test('sopa: las palabras están, no se tapan y se leen en ambos sentidos', () => {
  for (const n of [10, 12, 14]) for (const tema of P.temas) {
    const { letras, palabras } = L.armar(n, tema);
    assert.equal(letras.length, n * n);
    assert.equal(palabras.length, L.TAMANOS[n].palabras);
    for (const x of palabras) assert.equal(x.celdas.map(c => letras[c]).join(''), x.clave);
  }
  assert.deepEqual(L.recta(10, 0, 33), [0, 11, 22, 33]);
  assert.deepEqual(L.recta(10, 20, 2), [20, 11, 2]);
  assert.equal(L.recta(10, 0, 12), null);
  const m = L.crearMesa({ opciones: { n: 10, tema: 'azar' }, jugadores: 2, modo: 'maquina' }, 0);
  const [x] = m.palabras, hallar = (a, b) => L.accion(m, 1, { t: 'hallar', desde: a, hasta: b });
  assert.equal(L.visible(m).palabras[0].celdas, null);
  assert.ok(!hallar(0, 0) && !hallar(-1, 500) && !hallar('a', null));
  assert.ok(hallar(x.celdas.at(-1), x.celdas[0]) && !hallar(x.celdas[0], x.celdas.at(-1)));
  assert.equal(m.puntos[1], x.clave.length);
  while (m.fase === 'buscar') L.accion(m, 0, L.jugarMaquina(m));
  assert.equal(m.puntos[0] + m.puntos[1], m.palabras.reduce((s, p) => s + p.clave.length, 0));
});

test('dibuja: aciertos, casi, ayudas y puntos', () => {
  const m = D.crearMesa({ opciones: { vueltas: 1, tiempo: 60 }, jugadores: 3 }, 0);
  D.latir(m, 5000);
  assert.ok(!D.accion(m, 1, { t: 'elegir', palabra: 'perro' }, 0) && D.accion(m, 0, { t: 'elegir', palabra: 'árbol grande' }, 0));
  assert.deepEqual([D.visible(m).palabra, D.visible(m).vista], ['', '_____ ______']);
  const decir = (j, texto, t = 30000) => D.accion(m, j, { t: 'decir', texto }, t);
  assert.ok(!decir(0, 'árbol grande') && !decir(1, '  ') && !decir(1, 7));
  assert.ok(decir(1, 'casa') && !m.mensajes[0].casi && decir(1, 'arbol grand') && m.mensajes[1].casi);
  assert.ok(D.latir(m, 31000) && !D.latir(m, 31001) && m.ayudas.length === 1);
  assert.ok(decir(1, 'El ARBOL grandes') && m.mensajes.at(-1).texto === '' && !decir(1, 'otra'));
  assert.equal(m.ganados[1], 75);
  D.latir(m, 60001);
  assert.deepEqual([m.fase, m.puntos], ['resultado', [40, 75, 0]]);
  D.latir(m, 1e6);
  D.latir(m, 2e6);
  assert.deepEqual([m.fase, m.dibuja], ['elegir', 2], 'quien no elige pierde el turno');
});

test('dibuja entre dos: ambos suman lo mismo', () => {
  const m = D.crearMesa({ opciones: { vueltas: 1, tiempo: 60 }, jugadores: 2 }, 0);
  D.latir(m, 5000);
  D.accion(m, 0, { t: 'elegir', palabra: 'sol' }, 0);
  D.accion(m, 1, { t: 'decir', texto: 'Sol' }, 0);
  assert.deepEqual([m.puntos, m.logradas], [[100, 100], 1]);
});

test('dibuja: los trazos llegan en desorden sin dañar el dibujo', () => {
  const d = { serie: 1, edicion: 0, trazos: [] }, t = p => ({ c: 1, g: 1, p });
  const sumar = (i, p, edicion = 0) => D.sumarTrazo(d, { serie: 1, edicion, i, trazo: t(p) });
  assert.ok(sumar(0, 'aaaabbbb') && !sumar(0, 'aaaa') && !sumar(2, 'aaaa') && !sumar(0, 'aaaabbbbcccc', 1) && !sumar(1, 'a"b<') && !sumar(1, 'aaa'));
  assert.ok(!D.masNuevo({ ...d, trazos: [t('aaaa')] }, d) && D.masNuevo({ ...d, edicion: 1, trazos: [] }, d));
  assert.ok(!D.propioValido({ serie: 1, edicion: 0, trazos: [{ c: 99, g: 0, p: 'aaaa' }] }));
});

for (const n of [2, 4]) test(`en línea entre ${n}, con mensajes perdidos`, () => {
  const pasar = p => { p.mesa.limite = 1; };
  { // Ahorcado
    const [ps, repartir] = sala(SH, n, { pone: 'juego', vueltas: 1 }, { pone: 'turnos', vueltas: 3 });
    assert.ok(ps.every(p => p.opciones.pone === 'juego' && SH.ver(p)?.fase === 'previa'));
    for (let v = 0; v < 2; v++) {
      while (ps[0].mesa.fase !== 'fin') {
        pasar(ps[0]); SH.latir(ps[0]); repartir();
        if (ps[0].mesa.fase !== 'adivinar') continue;
        assert.ok(ps.slice(1).every(p => !p.mesa.palabra));
        for (let k = 0; k < 27 && ps[0].mesa.fase === 'adivinar'; k++) {
          ps.forEach((p, j) => { const a = H.jugarMaquina(ps[0].mesa, j, 'normal'); if (a) SH.hacer(p, a); });
          repartir();
        }
        assert.equal(ps[0].mesa.fase, 'resultado');
      }
      repartir();
      for (const p of ps) assert.deepEqual([SH.ver(p).puntos, p.acciones], [ps[0].mesa.puntos, []]);
      SH.revancha(ps[1]); SH.revancha(ps[0]); repartir();
      assert.ok(ps.every(p => SH.ver(p).fase === 'previa'));
    }
  }
  { // Sopa: todos piden la misma palabra y es de uno solo
    const [ps, repartir] = sala(SL, n, { n: 12, tema: 'animales' }, { n: 10, tema: 'azar' });
    assert.equal(SL.ver(ps[1]).letras, '');
    pasar(ps[0]); SL.latir(ps[0]); repartir();
    while (ps[0].mesa.fase === 'buscar') {
      const a = L.jugarMaquina(ps[0].mesa);
      ps.forEach((_, k) => SL.hacer(ps[(k + ps[0].version) % n], a));
      repartir();
    }
    assert.equal(ps[0].mesa.puntos.reduce((a, b) => a + b), ps[0].mesa.palabras.reduce((s, x) => s + x.clave.length, 0));
    for (const p of ps) assert.deepEqual(SL.ver(p), SL.ver(ps[0]));
  }
  { // Dibuja: el dibujo llega a todos
    const [ps, repartir] = sala(SD, n, { vueltas: 1, tiempo: 90 }, { vueltas: 2, tiempo: 60 });
    for (let k = 0; k < n; k++) {
      pasar(ps[0]); SD.latir(ps[0]); repartir();
      assert.equal(ps[1].mesa.dibuja, k);
      SD.hacer(ps[k], { t: 'elegir', palabra: 'gato' });
      ps[k].propio = { serie: ps[k].mesa.serie, edicion: 0, trazos: [{ c: k, g: 0, p: 'aabb' }] };
      repartir();
      ps.forEach((p, j) => { if (j !== k) { assert.equal(p.ajenos[k].trazos[0].c, k); SD.hacer(p, { t: 'decir', texto: 'gato' }); } });
      repartir();
      assert.ok(ps.every(p => SD.ver(p).fase === 'resultado' && SD.ver(p).palabra === 'gato'));
    }
    pasar(ps[0]); SD.latir(ps[0]); repartir();
    assert.ok(ps.every(p => SD.ver(p).fase === 'fin'));
  }
});

test('la sala ignora mensajes dañados', () => {
  const [[a, b]] = sala(SH, 2, { pone: 'turnos', vueltas: 1 }, { pone: 'juego', vueltas: 1 });
  for (const m of [null, 5, {}, { ...SH.publico(b), acciones: [{ n: 1 }] }, { ...SH.publico(b), acciones: 'x' }]) assert.equal(SH.presentar(a, m), false);
  for (const m of [{ ...SH.publico(a), opciones: null }, { ...SH.publico(a), opciones: { pone: 'x' } }]) assert.equal(SH.presentar(b, m), false);
});

test('palabras: no se repiten hasta que salen todas', () => {
  const lista = P.lista('colores'), salieron = [];
  for (let i = 0; i < lista.length; i++) {
    const [x] = P.frescas(lista);
    P.usar([x]);
    salieron.push(x);
  }
  assert.equal(new Set(salieron).size, lista.length);
  assert.equal(P.frescas(lista)[0], salieron[0], 'vuelve la más antigua');
});
