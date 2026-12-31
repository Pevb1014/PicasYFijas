const test = require('node:test');
const assert = require('node:assert/strict');
const Agua = require('../aros/agua.js');
const J = require('../aros/juego.js');
const S = require('../aros/sala.js');
const A = require('../comun/asientos.js');
const red = require('./red.js');

const correr = (t, segundos) => { let n = 0; for (let i = 0; i < segundos * 60; i++) n += Agua.avanzar(t, 1 / 60); return n; };

test('sin chorros los aros se quedan abajo y con un botonazo suben los de ese lado', () => {
  const t = Agua.crear();
  assert.equal(correr(t, 5), 0);
  assert.ok(t.aros.every(a => a.y > 300));
  for (let i = 0; i < 3; i++) Agua.pulsar(t, 0);
  correr(t, 1);
  const alto = l => Math.min(...l.map(a => a.y));
  assert.ok(alto(t.aros.filter(a => a.x < 150)) < 250 && alto(t.aros.filter(a => a.x > 150)) > 290);
});

test('un aro que cae sobre el palito queda encholado; de lado no entra', () => {
  const t = Agua.crear();
  t.aros.forEach((a, i) => { if (i > 1) a.x = 270; });
  Object.assign(t.aros[0], { x: 150, y: 150 });
  Object.assign(t.aros[1], { x: 118, y: 260 });
  assert.equal(correr(t, 4), 1);
  assert.deepEqual([t.aros[0].palito, t.aros[1].palito, Math.round(t.aros[0].x)], [1, -1, 150]);
  for (let i = 0; i < 10; i++) { Agua.pulsar(t, 0); Agua.pulsar(t, 1); correr(t, 0.3); }
  assert.equal(t.aros[0].palito, 1, 'ya no se sale');
});

test('quien apunta encholaría los ocho; todo queda dentro del tanque', () => {
  const tiempos = [];
  for (let k = 0; k < 9; k++) {
    const t = Agua.crear();
    while (t.encholados < Agua.AROS && t.tiempo < 400) {
      const libres = t.aros.filter(a => a.palito < 0);
      const cae = libres.some(a => a.vy > 0 && Agua.PALITOS.some(p => a.y < p.punta && Math.abs(a.x - p.x) < 16));
      if (!cae && Math.random() < 0.35) Agua.pulsar(t, libres.reduce((a, b) => b.y > a.y ? b : a).x < 150 ? 0 : 1);
      correr(t, 0.1);
      assert.ok(t.aros.every(a => a.x >= 20 && a.x <= 280 && a.y >= 0 && a.y <= Agua.FONDO));
    }
    tiempos.push(t.tiempo);
  }
  tiempos.sort((a, b) => a - b);
  assert.ok(tiempos[4] > 10 && tiempos[4] < 180, String(tiempos));
});

test('en línea: cuenta cada aro una vez, aunque se pierdan mensajes, y revancha', () => {
  const ps = [0, 1, 2].map(i => S.crear({ modo: 'linea', codigo: 'ABCDEF', anfitrion: !i, nombre: '', jugadores: 3, opciones: { tiempo: i ? 60 : 120 } }));
  const r = red(S, ps, () => Math.random() < 0.4), repartir = () => { for (let i = 0; i < 25; i++) r.repartir(1); };
  repartir();
  ps.sort((a, b) => A.yo(a.sala) - A.yo(b.sala));
  ps[0].mesa.limite = 1; S.latir(ps[0]); repartir();
  const { serie } = ps[1].mesa;
  S.hacer(ps[2], { t: 'enchola', serie, total: 1 });
  S.hacer(ps[2], { t: 'enchola', serie, total: 5 });
  repartir();
  for (let i = 1; i <= 8; i++) S.hacer(ps[1], { t: 'enchola', serie, total: i });
  repartir();
  for (const p of ps) assert.deepEqual([p.mesa.fase, p.mesa.puntos, p.mesa.ganadores], ['fin', [0, 8, 1], [1]]);
  S.revancha(ps[0]); repartir();
  ps[0].mesa.limite = 1; S.latir(ps[0]);
  S.hacer(ps[1], { t: 'enchola', serie, total: 1 });
  repartir();
  assert.ok(ps.every(p => p.mesa.puntos.every(x => !x)), 'un aviso viejo no cuenta');
});

test('los encholados se mueven con los chorros, no se salen y vuelven a su lugar', () => {
  const t = Agua.crear(), puestos = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]];
  puestos.forEach(([palito, puesto], i) => Object.assign(t.aros[i], { palito, puesto, x: Agua.PALITOS[palito].x }));
  t.encholados = 6;
  correr(t, 2);
  const quietos = t.aros.slice(0, 6), y0 = quietos.map(a => a.y);
  puestos.forEach(([, puesto], i) => assert.ok(Math.abs(y0[i] - (Agua.FONDO - 5 - puesto * Agua.GRUESO)) < 0.5));
  Agua.pulsar(t, 0);
  const sube = quietos.map(() => 0), ladea = quietos.map(() => 0);
  const revisar = () => quietos.forEach((a, i) => {
    sube[i] = Math.max(sube[i], y0[i] - a.y);
    ladea[i] = Math.max(ladea[i], Math.abs(a.giro));
    assert.ok(a.y > Agua.PALITOS[a.palito].punta + 5 && Math.abs(a.x - Agua.PALITOS[a.palito].x) <= 9, 'sigue en su palito');
    const encima = quietos.find(b => b.palito === a.palito && b.puesto === a.puesto + 1);
    assert.ok(!encima || a.y - encima.y > Agua.GRUESO - 0.01, 'no se atraviesan');
  });
  for (let i = 0; i < 60; i++) { correr(t, 1 / 60); revisar(); }
  console.log('Un toque a la izquierda sube:', sube.map(x => x.toFixed(0)).join(' '), 'ladea:', ladea.map(x => x.toFixed(2)).join(' '));
  assert.ok(sube[0] > 5 && ladea[0] > 0.1 && ladea[3] > 0.03);
  for (let i = 0; i < 1200; i++) { if (i % 12 === 0) { Agua.pulsar(t, 0); Agua.pulsar(t, 1); } correr(t, 1 / 60); revisar(); }
  assert.ok(t.aros.slice(0, 6).every((a, i) => a.palito === puestos[i][0]));
  correr(t, 6);
  quietos.forEach((a, i) => assert.ok(Math.abs(a.y - y0[i]) < 0.5 && Math.abs(a.giro) < 0.02));
});
