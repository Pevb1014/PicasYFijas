{
  const $ = id => document.getElementById(id);
  const GIRO = matchMedia('(prefers-reduced-motion:reduce)').matches ? 250 : 900; // milisegundos que rueda el dado
  const CARAS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  let mostrada = null; // mesa que se ve: mientras rueda el dado es la anterior, para no contar el resultado
  let girando = 0, cara = 1;
  let visto = 0; // último suceso que ya se animó
  let turnoApuesta = 0;

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8] });
  const crear = (etiqueta, texto, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });
  const pesos = x => `$${String(x).replace(/\B(?=(\d{3})+$)/g, '.')}`;

  function dado(n, clase = '') {
    const e = crear('div', '', `dado ${n === 1 ? 'uno' : ''} ${clase}`);
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', clase.includes('girando') ? 'Dado rodando' : `Dado: ${n}`);
    e.append(...CARAS[n].map(c => {
      const punto = document.createElement('i');
      punto.style.gridArea = `${Math.floor(c / 3) + 1} / ${c % 3 + 1}`;
      return punto;
    }));
    return e;
  }

  const numero = mesa => mesa?.historia.at(-1)?.n || 0;
  const lanzo = h => h && h.tipo !== 'pasa';
  function rodar() {
    const fin = Date.now() + GIRO;
    clearInterval(girando);
    girando = setInterval(() => {
      if (Date.now() < fin) {
        cara = cara % 6 + 1;
        return pintarDados(Sala.ver(app.partida()));
      }
      clearInterval(girando);
      girando = 0;
      app.pintar();
    }, 90);
  }

  function pintar(mesa) {
    // Un lanzamiento nuevo se anima; al abrir la partida se muestra directamente.
    if (mesa && !girando && visto !== numero(mesa)) {
      visto = numero(mesa);
      if (mostrada && lanzo(mesa.historia.at(-1))) rodar();
    }
    if (!girando) mostrada = mesa && structuredClone(mesa);
    const m = mostrada, jugando = ['lanzar', 'decidir'].includes(m?.fase);
    $('titulo').textContent = m ? `Vuelta ${m.vuelta} de ${m.total}` : '';
    $('pozo').textContent = pesos(m?.pozo || 0);
    pintarMonedas(m ? Math.min(30, Math.ceil(m.pozo / m.base)) : 0);
    pintarDados(mesa);

    const mio = jugando && !girando && (app.yo() < 0 || m.turno === app.yo());
    $('lanzar').hidden = !(mio && m.fase === 'lanzar');
    $('apostar').hidden = !(mio && m.fase === 'decidir');
    if (!$('apostar').hidden) prepararApuesta(m);

    $('puntos').hidden = !m;
    if (m) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos: pesos(puntos),
      detalle: !puntos ? 'Sin dinero' : '', activa: jugando ? m.turno === j : m.ganadores.includes(j) })));
    // La jugada más reciente ya se cuenta en el estado.
    $('historia').replaceChildren(...(m?.historia || []).slice(0, -1).toReversed().slice(0, 5).map(h => crear('li', narrar(h), `j${h.j}`)));
  }
  function pintarMonedas(cuantas) {
    const caja = $('monedas');
    if (caja.children.length === cuantas) return;
    // Repartidas en espiral, siempre en el mismo lugar.
    caja.replaceChildren(...Array.from({ length: cuantas }, (_, i) => {
      const e = document.createElement('i'), r = 41 * Math.sqrt((i + 9) / 39), a = i * 2.4;
      e.style.left = `${50 + r * Math.cos(a)}%`;
      e.style.top = `${50 + r * Math.sin(a)}%`;
      return e;
    }));
  }
  function pintarDados(mesa) {
    const h = mesa?.historia.at(-1);
    if (!h) return $('dados').replaceChildren(crear('span', mesa ? 'El dado aparece aquí.' : ''));
    const partes = h.previo ? [dado(h.previo, 'previo'), crear('span', girando ? 'necesita más' : h.dado > h.previo ? 'es menor que' : h.dado === h.previo ? 'es igual a' : 'es mayor que')] : [];
    $('dados').replaceChildren(...partes, dado(girando ? cara : h.dado, girando ? 'girando' : ''));
  }

  function prepararApuesta(m) {
    const tope = Juego.maximo(m), paso = Juego.paso(m), ganan = [3, 4, 5, 6].filter(x => x > m.dado);
    if (turnoApuesta === numero(m)) return pintarApuesta();
    turnoApuesta = numero(m);
    $('ayuda-apuesta').textContent = `Sacaste ${m.dado}. Si apuestas, ganas con ${ganan.length > 1 ? `${ganan.slice(0, -1).join(', ')} o ${ganan.at(-1)}` : ganan[0]}.`;
    Object.assign($('monto'), { min: paso, max: tope, step: paso });
    const mitad = Math.max(paso, Math.floor(tope / 2 / paso) * paso);
    const rapidas = [[tope === m.pozo ? 'Todo' : 'Lo que tengo', tope], ['La mitad', mitad], ['Una base', m.base]].filter(([, x], i, l) => x <= tope && l.findIndex(y => y[1] === x) === i);
    $('rapidas').replaceChildren(...rapidas.map(([texto, x]) => {
      const b = crear('button', texto);
      b.type = 'button';
      b.append(crear('small', pesos(x)));
      b.dataset.monto = x;
      b.onclick = () => { $('monto').value = x; pintarApuesta(); };
      return b;
    }));
    $('monto').value = Math.min(m.base, tope);
    pintarApuesta();
  }
  function pintarApuesta() {
    const x = Number($('monto').value);
    $('confirmar').textContent = `Apostar ${pesos(x)}`;
    $('monto').setAttribute('aria-valuetext', pesos(x));
    for (const b of $('rapidas').children) b.setAttribute('aria-pressed', Number(b.dataset.monto) === x);
  }

  function narrar({ j, tipo, dado: d, previo, monto, repuso }) {
    const tu = j === app.yo(), quien = tu ? '' : `${app.nombreDe(j)} `, v = (a, b) => tu ? a : b;
    const saco = `${quien}${v('Sacaste', 'sacó')}`;
    const texto = {
      pone: `${saco} 1 y ${monto ? `${v('pusiste', 'puso')} ${pesos(monto)} en el pozo` : `no ${v('tienes', 'tiene')} con qué pagar`}.`,
      toma: `${saco} 6 y ${v('tomaste', 'tomó')} ${pesos(monto)}.`,
      saca: `${saco} ${d}.`,
      sin: `${saco} ${d}, pero no ${v('tienes', 'tiene')} dinero para apostar.`,
      pasa: `${saco} ${d} y no ${v('apostaste', 'apostó')}.`,
      gana: `${saco} ${previo}, ${v('apostaste', 'apostó')} ${pesos(monto)} y luego ${v('sacaste', 'sacó')} ${d}: ¡${v('ganaste', 'ganó')}!`,
      pierde: `${saco} ${previo}, ${v('apostaste', 'apostó')} ${pesos(monto)} y luego ${v('sacaste', 'sacó')} ${d}: ${v('perdiste', 'perdió')}.`,
    }[tipo];
    return texto + (repuso ? ' El pozo quedó vacío y todos pusieron otra base.' : '');
  }
  function estado() {
    const m = mostrada;
    if (girando) return 'Rueda el dado…';
    if (m.fase === 'fin') return app.ganador(m);
    const h = m.historia.at(-1), nombre = app.nombreDe(m.turno), mio = m.turno === app.yo();
    const sigue = m.fase === 'lanzar' ? (mio ? 'Te toca lanzar.' : `Le toca a ${nombre}.`) : m.fase === 'decidir' ? (mio ? '¿Apuestas?' : `${nombre} decide si apuesta.`) : 'Se acabó la partida.';
    return `${h ? `${narrar(h)} ` : ''}${sigue}`;
  }

  const app = AppMesa({ juego: 'guayabita', pintar, estado,
    alAbrir: () => { clearInterval(girando); girando = 0; mostrada = null; turnoApuesta = 0; },
    leerOpciones: () => {
      const elegido = nombre => Number(document.querySelector(`[name=${nombre}]:checked`).value);
      return { base: elegido('base'), vueltas: elegido('vueltas') };
    } });
  // Quien juega: en multijugador local, a quien le toca.
  const jugar = accion => {
    if (girando) return;
    document.activeElement.blur();
    app.hacer(accion, app.yo() < 0 ? mostrada.turno : undefined);
  };

  $('lanzar').onclick = () => jugar({ t: 'lanzar' });
  $('pasar').onclick = () => jugar({ t: 'pasar' });
  $('monto').oninput = pintarApuesta;
  $('apostar').onsubmit = e => {
    e.preventDefault();
    jugar({ t: 'apostar', monto: Number($('monto').value) });
  };
  $('muestra').append(dado(1), dado(3), dado(6));
  app.iniciar();
}
