const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../pinball/mesa.js');
const J = require('../pinball/juego.js');
const S = require('../pinball/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const correr = (t, s, hacer = () => {}) => { for (let i = 0; i < s * 60 && t.bola; i++) { hacer(t); P.avanzar(t, 1 / 60); } };

test('el lanzamiento, flojo o fuerte, siempre llega al campo', () => {
  for (const f of [0, 0.3, 0.6, 1]) {
    const t = P.crear();
    correr(t, 0.1);
    assert.ok(t.enCarril && P.lanzar(t, f) && !P.lanzar({ ...t, enCarril: false }, f));
    let salio = false;
    correr(t, 2, () => { salio ||= !t.enCarril; });
    assert.ok(salio, String(f));
  }
});

test('la paleta devuelve la bola hacia arriba y en reposo la deja rodar', () => {
  for (const lado of [0, 1]) {
    const caida = oprimir => {
      const t = P.crear();
      Object.assign(t, { enCarril: false, bola: { x: lado ? 182 : 114, y: 470, vx: 0, vy: 30 } });
      let alto = 999;
      correr(t, 1.2, () => { P.oprimir(t, lado, oprimir && t.tiempo > 0.05); if (t.bola) alto = Math.min(alto, t.bola.y); });
      return alto;
    };
    assert.ok(caida(true) < 330, `lado ${lado}: ${caida(true)}`);
    assert.ok(caida(false) > 440);
  }
});

test('blancos, luces y salvavidas', () => {
  const t = P.crear();
  Object.assign(t, { enCarril: false, blancos: [true, false, true, false, false, false], bola: { x: 40, y: 336, vx: -300, vy: 0 } });
  correr(t, 0.2);
  assert.equal(t.puntos, 250 + 2500);
  assert.ok(P.salvavidas(t) && t.blancos.every(b => !b));
  Object.assign(t.bola, { x: 148, y: 555, vx: 0, vy: 300 });
  P.avanzar(t, 0.05); correr(t, 0.3);
  assert.ok(t.bola && t.enCarril, 'la salva');
  Object.assign(t, { enCarril: false, luces: [true, true, false], tiempo: 100, hasta: 0, puntos: 0 });
  Object.assign(t.bola, { x: 188, y: 92, vx: 0, vy: 0 });
  P.avanzar(t, 1 / 60);
  assert.deepEqual([t.multiplica, t.puntos], [2, 50 + 1000]);
  Object.assign(t.bola, { x: 148, y: 555, vx: 0, vy: 300 });
  let perdidas = 0;
  for (let i = 0; i < 30; i++) perdidas += P.avanzar(t, 1 / 60);
  assert.equal(perdidas, 1);
});

test('la bola nunca se sale ni queda trabada', () => {
  for (let k = 0; k < 12; k++) {
    const t = P.crear();
    let usa = 0;
    correr(t, 90, () => {
      if (t.enCarril) P.lanzar(t, Math.random());
      const b = t.bola;
      assert.ok(b.x > 11 && b.x < 309 && b.y > 11, `${b.x}, ${b.y}`);
      if (b.y > 455 && Math.random() < 0.4) usa = t.tiempo + 0.12;
      P.oprimir(t, 0, usa > t.tiempo); P.oprimir(t, 1, usa > t.tiempo);
    });
    assert.ok(t.puntos > 0);
  }
});

test('local: se turnan una bola; al final gana quien sume más', () => {
  const m = J.crearMesa({ jugadores: 3, modo: 'local' }, 0);
  J.latir(m, 3000);
  const orden = [];
  while (m.fase === 'jugar') {
    const j = m.turno;
    orden.push(j);
    assert.ok(!J.accion(m, (j + 1) % 3, { t: 'puntos', serie: 1, total: 1e6 }));
    assert.ok(J.accion(m, j, { t: 'perdida', serie: 1, quedan: m.bolas[j] - 1, total: m.puntos[j] + 100 * (j + 1) }));
  }
  assert.deepEqual([orden, m.puntos, m.ganadores], [[0, 1, 2, 0, 1, 2, 0, 1, 2], [300, 600, 900], [2]]);
});

test('en línea: puntos y bolas, aunque se pierdan mensajes, y revancha', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: {} }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  ps[0].mesa.limite = 1; S.latir(ps[0]); repartir();
  S.hacer(ps[2], { t: 'puntos', serie: 1, total: 500 });
  for (const q of [2, 2, 1, 0]) S.hacer(ps[2], { t: 'perdida', serie: 1, quedan: q, total: 900 });
  repartir();
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.puntos, p.mesa.bolas], ['jugar', [0, 0, 900], [3, 3, 0]]);
  ps[0].mesa.limite = 1; S.latir(ps[0]); repartir();
  for (const p of ps) assert.deepEqual(p.mesa.ganadores, [2]);
  S.revancha(ps[0]); repartir();
  assert.ok(ps.every(p => p.mesa.serie === 2 && p.mesa.fase === 'previa'));
});
