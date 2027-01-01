const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const D = require('../comun/sorteo.js');
const J = require('../guayabita/juego.js');
const S = require('../guayabita/sala.js');
const red = require('./red.js');
require('../comun/asientos.js').sortear = () => 0;

test('SHA-256 coincide con el de Node en todos los largos', () => {
  for (let n = 0; n < 200; n++) {
    const texto = 'picas y fijas 0123'.repeat(12).slice(0, n);
    assert.equal(D.sha256(texto), createHash('sha256').update(texto).digest('hex'), String(n));
  }
});

test('cada número solo sirve en su sorteo y para su ancla', () => {
  const a = D.nueva(), b = D.nueva(), ancla = { n: 0, valor: D.valor(a, 0) };
  assert.ok(D.sigue(ancla, 1, D.valor(a, 1)) && D.sigue(ancla, 7, D.valor(a, 7)), 'se pueden saltar sorteos perdidos');
  assert.ok(!D.sigue(ancla, 1, D.valor(b, 1)) && !D.sigue(ancla, 2, D.valor(a, 1)) && !D.sigue(ancla, 0, D.valor(a, 0)));
  for (const malo of [null, 5, '', 'f'.repeat(63), 'F'.repeat(64), {}]) assert.ok(!D.sigue(ancla, 1, malo));
  assert.ok(!D.sigue(ancla, D.LARGO + 1, D.valor(a, 1)));
});

test('las seis caras salen por igual y dependen del número de cada uno', () => {
  const s = [D.nueva(), D.nueva()], veces = [0, 0, 0, 0, 0, 0], N = 6000;
  for (let n = 1; n <= N; n++) veces[D.cara(n, s.map(x => D.valor(x, n))) - 1]++;
  const chi = veces.reduce((t, v) => t + (v - N / 6) ** 2 / (N / 6), 0);
  assert.ok(chi < 30, `${veces}`); // con un dado justo se supera una vez en 70.000
  const caras = new Set(Array.from({ length: 100 }, () => D.cara(1, [D.valor(s[0], 1), D.sha256(D.nueva())])));
  assert.equal(caras.size, 6, 'con el número de uno solo no se sabe el resultado');
});

// Partida en línea con el reloj controlado. `cambiar` altera lo que publica quien dirige.
// Con `agregan`, cada tanto alguien pone más dinero, sobre todo cuando uno se queda con todo.
function mesa(t, n, { vueltas = 5, perder, cambiar, agregan, montos } = {}) {
  let ahora = 1e6;
  t.mock.method(Date, 'now', () => ahora);
  const ps = Array.from({ length: n }, (_, i) => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: `J${i}`, jugadores: n,
    opciones: { base: 1000, vueltas }, propio: { monto: montos?.[i] || 5000 * (i + 1) } }));
  const Falsa = { ...S, publico: p => { const m = structuredClone(S.publico(p)); if (p === ps[0] && m.mesa) cambiar?.(m.mesa); return m; } };
  const r = red(Falsa, ps, perder);
  const mover = (p, a) => S.hacer(p, a);
  const x = { ps, r, mover, agregados: 0, quiebras: 0,
    pasa(ms) { ahora += ms; S.latir(ps[0]); },
    listos() { for (let i = 0; i < 60 && !ps.every(p => p.mesa); i++) r.repartir(1); this.pasa(J.TIEMPOS.previa); r.repartir(perder ? 15 : 2); },
    jugar() {
      for (let i = 0; i < 3000 && ps[0].mesa.fase !== 'fin'; i++) {
        const m = ps[0].mesa, p = ps.find(x => S.yo(x) === m.turno);
        if (agregan) for (const q of ps) {
          const v = S.ver(q), j = S.yo(q);
          if (v && J.puedeAgregar(v) && Math.random() < (v.fase === 'quiebra' ? 0.3 : 0.004)) { mover(q, { t: 'agregar', monto: 100 * (1 + Math.floor(Math.random() * 15)), serie: v.serie }); x.agregados++; }
        }
        if (m.fase === 'cierre') this.pasa(J.TIEMPOS.cierre);
        else if (S.ver(p).fase === m.fase && S.ver(p).numero === m.numero && !p.acciones.length) { const a = J.jugarMaquina(S.ver(p), m.turno, 'facil'); if (a) mover(p, a); }
        r.repartir(1);
        if (m.fase === 'quiebra' && !x.en) x.quiebras++;
        x.en = m.fase === 'quiebra';
        this.pasa(200);
      }
      for (let i = 0; i < 40; i++) r.repartir(1);
    } };
  return x;
}

test('partidas completas: todos comprueban cada dado y nada les extraña', t => {
  for (const [n, pierde] of [[2, 0], [4, 0], [8, 0], [3, 0.3]]) {
    const x = mesa(t, n, { perder: pierde ? () => Math.random() < pierde : undefined });
    x.listos();
    for (let k = 0; k < 2; k++) {
      x.jugar();
      for (const p of x.ps) {
        assert.equal(p.mesa.fase, 'fin');
        assert.equal(p.privado.sospecha, '', `${n} jugadores`);
        assert.deepEqual(p.mesa.saldo, x.ps[0].mesa.saldo);
        if (!pierde) assert.equal(p.privado.comprobados, p.mesa.tiros);
      }
      if (!pierde) assert.ok(x.ps[0].mesa.faltas.every(f => f === 0));
      S.revancha(x.ps[0]);
      x.r.repartir(pierde ? 20 : 2);
      x.pasa(J.TIEMPOS.previa);
    }
  }
});

test('agregar dinero, quebrar y seguir no despierta sospechas, ni perdiendo mensajes', t => {
  let agregados = 0, quiebras = 0;
  for (let k = 0; k < 24; k++) {
    const n = k % 4 === 3 ? 3 : 2, x = mesa(t, n, { vueltas: 20, agregan: true, montos: [1000, 1100, 1000], perder: k % 2 ? () => Math.random() < 0.3 : undefined });
    x.listos();
    x.jugar();
    agregados += x.agregados;
    quiebras += x.quiebras;
    const m = x.ps[0].mesa;
    assert.equal(m.fase, 'fin');
    assert.equal(m.saldo.reduce((a, b) => a + b), 0);
    for (const p of x.ps) {
      assert.deepEqual([p.mesa.fase, p.privado.sospecha, p.mesa.montos], ['fin', '', m.montos]);
      assert.ok(m.agregado[S.yo(p)] <= (p.privado.agregue?.monto || 0));
    }
  }
  console.log('Dinero agregado', agregados, 'veces; quiebras:', quiebras);
  assert.ok(agregados > 20 && quiebras > 0, `${agregados} ${quiebras}`);
});

test('quien dirige no publica los números que van llegando, y recargar no cambia nada', t => {
  const x = mesa(t, 2);
  x.listos();
  const vistos = [];
  const publico = S.publico(x.ps[0]);
  S.hacer(x.ps[0], { t: 'lanzar' });
  assert.equal(x.ps[0].mesa.fase, 'dado');
  S.avanzar(x.ps[0], x.r.ultimos[0]);
  vistos.push(JSON.stringify(S.publico(x.ps[0]).mesa));
  assert.ok(x.ps[0].mesa.tiro.valores.some(Boolean) && !vistos[0].includes(x.ps[0].mesa.tiro.valores.find(Boolean)));
  assert.ok(!JSON.stringify(publico).includes(x.ps[0].privado.semilla) && !JSON.stringify(S.publico(x.ps[1])).includes(x.ps[1].privado.semilla));
  Object.assign(x.ps[1], JSON.parse(JSON.stringify(x.ps[1])));
  x.jugar();
  assert.deepEqual(x.ps.map(p => p.privado.sospecha), ['', '']);
  assert.equal(x.ps[1].privado.comprobados, x.ps[1].mesa.tiros);
});

test('si un dispositivo no responde, se lanza sin él y queda anotado', t => {
  const x = mesa(t, 3, { perder: (de, a) => (de === 2 || a === 2) && x.cortado });
  x.listos();
  x.cortado = true;
  const m = x.ps[0].mesa, mudo = S.yo(x.ps[2]);
  S.hacer(x.ps.find(p => S.yo(p) === 0), { t: 'lanzar' });
  x.r.repartir(3);
  assert.equal(m.fase, 'dado', 'lo espera');
  x.pasa(J.TIEMPOS.sorteo);
  assert.notEqual(m.fase, 'dado');
  assert.deepEqual(m.faltas.map((f, j) => f === (j === mudo ? 1 : 0)), [true, true, true]);
  x.cortado = false;
  x.pasa(5000);
  for (let i = 0; i < 120; i++) { x.r.repartir(1); x.pasa(1000); }
  assert.deepEqual(x.ps.map(p => p.privado.sospecha), ['', '', '']);
  assert.ok(m.cadenas[mudo].n > 1, 'vuelve a participar');
});

test('los demás dispositivos descubren las trampas de quien dirige', t => {
  const ficha = D.nueva();
  const trampas = {
    'cambiar el dado': ['dado', m => { if (m.prueba) m.prueba.dado = m.prueba.dado % 6 + 1; }],
    'cambiar el número de alguien': ['dado', m => { if (m.prueba) { const k = m.prueba.valores.length - 1; m.prueba.valores[k] = D.valor(ficha, 1); m.prueba.dado = D.cara(m.prueba.n, m.prueba.valores); } }],
    'cambiar las huellas de todos': ['dado', m => { m.cadenas = m.cadenas.map(c => ({ n: c.n, valor: D.valor(ficha, c.n) })); }],
    'pedir números por adelantado': ['dado', m => { if (m.tiro) m.tiro.n += 5; }],
    'mover dinero': ['cuentas', m => { if (m.tiros > 1) { m.puntos[0] += 100; m.puntos[1] -= 100; } }],
    'inventar dinero': ['cuentas', m => { m.puntos[0] += 100; }],
    'cambiar un monto': ['cuentas', m => { if (m.tiros > 1) { m.montos[0] -= 1000; m.montos[1] += 1000; } }],
    'cambiar las cuentas del final': ['cuentas', m => { if (m.fase === 'fin') { m.saldo[0] += 500; m.saldo[1] -= 500; } }],
    'cambiar lo acumulado en la revancha': ['cuentas', m => { if (m.serie === 2) { m.saldo[0] += 500; m.saldo[1] -= 500; } }],
    'agregar a nombre de otro': ['cuentas', m => { if (m.tiros > 1) for (const l of [m.agregado, m.montos, m.puntos]) l[1] += 1000; }],
    'agregar sin decirlo': ['cuentas', m => { if (m.tiros > 1) for (const l of [m.montos, m.puntos]) l[0] += 1000; }],
    'cambiar la apuesta': ['cuentas', m => { for (const x of [m.tiro, m.prueba]) if (x?.monto > 100) x.monto -= 100; }],
  };
  for (const [nombre, [que, cambiar]] of Object.entries(trampas)) {
    const x = mesa(t, 2, { cambiar, vueltas: 20 });
    x.listos();
    x.jugar();
    S.revancha(x.ps[0]);
    x.r.repartir(3);
    assert.equal(x.ps[1].privado.sospecha, que, nombre);
  }
});
