// Geometría del tangram. No toca la página.
//
// La unidad es el lado corto del triángulo pequeño, así que las siete piezas suman un área
// de 8. Cada pieza colocada es { x, y, r, e }: su centro, los giros de 45° y si está
// reflejada. Las listas de piezas siempre van en el orden de PIEZAS. El eje y crece hacia abajo.
const Geometria = (() => {
  const Q = Math.SQRT2, AREA = 8;
  const FORMAS = {
    grande: [[0, 0], [2, 0], [0, 2]], mediano: [[0, 0], [Q, 0], [0, Q]], pequeno: [[0, 0], [1, 0], [0, 1]],
    cuadrado: [[0, 0], [1, 0], [1, 1], [0, 1]], paralelogramo: [[0, 0], [1, 0], [2, 1], [1, 1]],
  };
  const PIEZAS = ['grande', 'grande', 'mediano', 'pequeno', 'pequeno', 'cuadrado', 'paralelogramo'];
  // Vértices alrededor del centro. En estas figuras coincide con el promedio de los vértices.
  const LOCALES = PIEZAS.map(t => {
    const f = FORMAS[t], cx = f.reduce((s, p) => s + p[0], 0) / f.length, cy = f.reduce((s, p) => s + p[1], 0) / f.length;
    return f.map(([x, y]) => [x - cx, y - cy]);
  });

  function girado([x, y], r, e) {
    const a = r * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), k = e ? -x : x;
    return [k * c - y * s, k * s + y * c];
  }
  const vertices = (i, p) => LOCALES[i].map(v => { const [x, y] = girado(v, p.r, p.e); return [x + p.x, y + p.y]; });
  const todas = piezas => piezas.map((p, i) => vertices(i, p));

  const area = l => l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y; }, 0) / 2;
  const derecho = l => area(l) < 0 ? [...l].reverse() : l; // siempre en el mismo sentido
  const lado = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

  // Área común de dos polígonos convexos: recorta uno con cada lado del otro.
  function comun(a, b) {
    let r = derecho(a);
    const con = derecho(b);
    for (let i = 0; i < con.length && r.length; i++) {
      const p = con[i], q = con[(i + 1) % con.length], antes = r;
      r = [];
      antes.forEach((v, k) => {
        const u = antes[(k + antes.length - 1) % antes.length], dv = lado(p, q, v), du = lado(p, q, u);
        if ((dv >= 0) !== (du >= 0)) { const t = du / (du - dv); r.push([u[0] + t * (v[0] - u[0]), u[1] + t * (v[1] - u[1])]); }
        if (dv >= 0) r.push(v);
      });
    }
    return r.length > 2 ? Math.abs(area(r)) : 0;
  }
  function solape(poligonos) {
    let s = 0;
    poligonos.forEach((a, i) => poligonos.slice(i + 1).forEach(b => { s += comun(a, b); }));
    return s;
  }

  // Una silueta es su contorno: una lista de polígonos, con los huecos en sentido contrario.
  // Lo que un convexo tiene en común con ella se suma por triángulos con signo.
  const comunSilueta = (a, lazos) => lazos.reduce((s, l) => s + l.slice(1, -1).reduce((t, p, i) => {
    const triangulo = [l[0], p, l[i + 2]];
    return t + Math.sign(area(triangulo)) * comun(a, triangulo);
  }, 0), 0);
  function centroide(lazos) {
    let x = 0, y = 0, total = 0;
    for (const l of lazos) l.forEach(([a, b], i) => {
      const [c, d] = l[(i + 1) % l.length], k = a * d - c * b;
      x += (a + c) * k; y += (b + d) * k; total += k;
    });
    return [x / total / 3, y / total / 3];
  }

  // Si las piezas cubren la silueta, sin importar cuál va en cada lugar. Devuelve cuánto
  // mover el conjunto para que calce justo, o null. Perdona que toda la figura quede corrida.
  function completa(piezas, lazos, corrida = 0.6) {
    const a = todas(piezas).map(derecho);
    if (solape(a) > 0.1) return null;
    const [x, y] = centroide(a), [mx, my] = centroide(lazos), dx = mx - x, dy = my - y;
    if (Math.hypot(dx, dy) > corrida) return null;
    const cubierto = a.reduce((s, l) => s + comunSilueta(l.map(p => [p[0] + dx, p[1] + dy]), lazos), 0);
    return cubierto >= AREA * 0.98 ? [dx, dy] : null;
  }

  const cerca = (a, b, eps = 1e-3) => Math.hypot(a[0] - b[0], a[1] - b[1]) < eps;
  function alSegmento(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return { t, d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) };
  }

  // Contorno de la figura, sin las divisiones de adentro: una lista de polígonos.
  // Parte cada lado donde toca un vértice de otra pieza y quita los tramos que comparten dos.
  function contorno(piezas) {
    const poligonos = todas(piezas).map(derecho), puntos = poligonos.flat();
    let tramos = poligonos.flatMap(l => l.flatMap((a, i) => {
      const b = l[(i + 1) % l.length];
      const cortes = [...puntos.map(p => ({ p, ...alSegmento(p, a, b) })).filter(x => x.d < 1e-3 && !cerca(x.p, a) && !cerca(x.p, b)).sort((x, y) => x.t - y.t).map(x => x.p), b];
      const partes = [];
      let desde = a;
      for (const c of cortes) if (!cerca(desde, c)) { partes.push([desde, c]); desde = c; }
      return partes;
    }));
    tramos = tramos.filter(([a, b]) => !tramos.some(([c, d]) => cerca(a, d) && cerca(b, c)));
    const lazos = [];
    while (tramos.length) {
      const lazo = [tramos.shift()];
      while (!cerca(lazo.at(-1)[1], lazo[0][0])) {
        const [a, b] = lazo.at(-1), siguen = tramos.filter(t => cerca(t[0], b));
        if (!siguen.length) break;
        // Donde dos partes se tocan en un punto, dobla lo más posible para no cruzar a la otra.
        const giro = ([c, d]) => Math.atan2(lado(a, b, d), (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]));
        const elegido = siguen.reduce((m, t) => giro(t) > giro(m) ? t : m);
        tramos.splice(tramos.indexOf(elegido), 1);
        lazo.push(elegido);
      }
      const l = lazo.map(t => t[0]);
      lazos.push(l.filter((p, i) => Math.abs(lado(l[(i + l.length - 1) % l.length], p, l[(i + 1) % l.length])) > 1e-3));
    }
    return lazos.filter(l => l.length > 2);
  }

  function distancia(a, b) {
    let d = Infinity;
    for (const [p, q] of [[a, b], [b, a]]) for (const v of p) q.forEach((c, i) => { d = Math.min(d, alSegmento(v, c, q[(i + 1) % q.length]).d); });
    return d;
  }
  // Qué le falta a una figura inventada para servir de acertijo: '' si está bien.
  function problema(piezas) {
    const l = todas(piezas);
    if (solape(l) > 0.05) return 'encima';
    const vistas = new Set([0]), pila = [0];
    while (pila.length) {
      const i = pila.pop();
      l.forEach((b, k) => { if (!vistas.has(k) && distancia(l[i], b) < 0.02) { vistas.add(k); pila.push(k); } });
    }
    return vistas.size < l.length ? 'sueltas' : '';
  }

  // Imán: cuánto mover la pieza i para que encaje con otra pieza o con la silueta, o null.
  // `lazos` es el contorno de la silueta. Solo actúa a menos de `alcance`.
  function iman(piezas, i, lazos = [], alcance = 0.28) {
    const l = todas(piezas), mia = l[i], otras = l.filter((_, k) => k !== i), blancos = [...otras, ...lazos];
    const lados = p => p.map((a, k) => [a, p[(k + 1) % p.length]]);
    const mover = ([dx, dy]) => mia.map(([x, y]) => [x + dx, y + dy]);
    const pisa = d => { const m = mover(d); return otras.reduce((s, o) => s + comun(m, o), 0); };
    function candidatos(base, soloPor) {
      const m = mover(base), lista = [];
      const poner = (dx, dy, extra) => {
        const largo = Math.hypot(dx, dy);
        if (largo > alcance || (soloPor && Math.abs(dx * soloPor[1] - dy * soloPor[0]) > 1e-6)) return;
        lista.push({ d: [base[0] + dx, base[1] + dy], costo: largo + extra });
      };
      for (const b of blancos) {
        for (const v of m) for (const t of b) poner(t[0] - v[0], t[1] - v[1], 0);
        for (const [a1, a2] of lados(m)) for (const [b1, b2] of lados(b)) {
          const ux = b2[0] - b1[0], uy = b2[1] - b1[1], largo = Math.hypot(ux, uy), nx = -uy / largo, ny = ux / largo;
          if (Math.abs((a2[0] - a1[0]) * nx + (a2[1] - a1[1]) * ny) > 1e-6) continue; // no son paralelos
          const en = p => ((p[0] - b1[0]) * ux + (p[1] - b1[1]) * uy) / largo, desde = Math.min(en(a1), en(a2)), hasta = Math.max(en(a1), en(a2));
          if (Math.min(hasta, largo) - Math.max(desde, 0) < 0.1) continue;
          const falta = (b1[0] - a1[0]) * nx + (b1[1] - a1[1]) * ny;
          if (Math.abs(falta) < alcance) lista.push({ d: [base[0] + nx * falta, base[1] + ny * falta], costo: Math.abs(falta) + 0.07, por: [ux / largo, uy / largo] });
        }
      }
      return lista.filter(c => !soloPor || !c.por).sort((a, b) => a.costo - b.costo);
    }
    const antes = pisa([0, 0]), sirve = c => pisa(c.d) <= Math.max(0.02, Math.min(antes, 0.02));
    const primero = candidatos([0, 0]).find(sirve);
    if (!primero) return null;
    // Pegada a un lado, todavía puede deslizarse por él hasta un vértice.
    const segundo = primero.por && candidatos(primero.d, primero.por).find(sirve);
    return (segundo || primero).d;
  }

  const caja = l => { const xs = l.flat().map(p => p[0]), ys = l.flat().map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), ancho: Math.max(...xs) - Math.min(...xs), alto: Math.max(...ys) - Math.min(...ys) }; };
  // Mueve una figura para que quede centrada en (cx, cy).
  function centrar(piezas, cx, cy) {
    const c = caja(todas(piezas)), dx = cx - c.x - c.ancho / 2, dy = cy - c.y - c.alto / 2;
    return piezas.map(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
  }
  const valida = l => Array.isArray(l) && l.length === PIEZAS.length && l.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) < 100 && Math.abs(p.y) < 100 && Number.isInteger(p.r) && typeof p.e === 'boolean');

  return { AREA, FORMAS, PIEZAS, girado, vertices, todas, area, comun, comunSilueta, solape, completa, contorno, problema, iman, caja, centrar, valida };
})();
if (typeof module !== 'undefined') module.exports = Geometria;
