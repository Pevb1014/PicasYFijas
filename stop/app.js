{
  const $ = id => document.getElementById(id);
  const CLAVE = 'stop';
  const FASES = ['espera', 'inicio', 'lista', 'escribir', 'cerrada', 'votar', 'resultado', 'fin'];

  // La partida se describe en sala.js. Aquí también se guarda lo que aún no se envía:
  // escrito[] (palabras) y rechazo[] (votos marcados).
  let partida = Menu.leer(CLAVE, p => p.modo === 'linea' && FASES.includes(p.fase) && p.sala.fuera && Array.isArray(p.categorias)
    && (!['escribir', 'cerrada', 'votar', 'resultado', 'fin'].includes(p.fase) || p.actas[p.sala.ronda]));
  let hojaPintada = '';
  let revisionPintada = '';
  let fasePintada = '';

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8], modos: ['linea'] });
  $('categorias').innerHTML = Object.entries(Juego.CATEGORIAS).map(([c, texto], i) =>
    `<label><input type="checkbox" name="categoria" value="${c}"${i < 8 ? ' checked' : ''}><span>${texto}</span></label>`).join('');

  const enlace = Menu.crearEnlace({ juego: 'stop', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);
  const yo = () => Asientos.yo(partida.sala);
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());
  const nombres = lista => Menu.enumerar(lista.map(nombreDe));
  const acta = () => partida.actas[partida.sala.ronda];

  function ajustarFormulario() {
    Menu.ajustarFormulario();
    $('reglas').hidden = $('sala-unir').checked; // las decide quien crea la sala
  }
  function mostrarInicio() {
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida;
    ajustarFormulario();
  }
  function mostrarPartida() {
    hojaPintada = revisionPintada = '';
    $('inicio').hidden = true;
    $('partida').hidden = false;
    enlace.conectar();
    pintar();
    scrollTo(0, 0);
  }

  // ---- Escribir ----
  const problema = i => {
    const palabra = partida.escrito[i], { letra } = acta();
    return Juego.vacia(palabra) ? 'falta' : Juego.empiezaPor(palabra, letra) ? '' : 'letra';
  };
  const hojaLlena = () => partida.escrito.every((_, i) => !problema(i));

  function pintarHoja() {
    const p = partida, id = `${p.sala.codigo}-${p.sala.ronda}`;
    if (hojaPintada !== id) {
      hojaPintada = id;
      $('escribir').replaceChildren(...p.categorias.map((c, i) => {
        const caja = document.createElement('label'), campo = document.createElement('input');
        Object.assign(campo, { value: p.escrito[i], maxLength: Juego.LARGO, autocomplete: 'off', spellcheck: false, enterKeyHint: 'next', id: `palabra-${c}` });
        campo.setAttribute('autocorrect', 'off');
        campo.oninput = () => {
          if (partida.fase !== 'escribir') return;
          partida.escrito[i] = campo.value;
          guardar();
          pintarAvance();
        };
        caja.append(Juego.CATEGORIAS[c], campo);
        return caja;
      }));
      $('escribir').querySelector('input').focus();
    }
    pintarAvance();
  }
  function pintarAvance() {
    $('escribir').querySelectorAll('input').forEach((campo, i) => campo.classList.toggle('mal', problema(i) === 'letra'));
    $('accion').setAttribute('aria-disabled', !hojaLlena());
  }
  function pintarTiempo() {
    if (!partida || partida.fase !== 'escribir' || $('partida').hidden) return;
    const quedan = Math.max(0, Math.ceil(partida.tiempo - (Date.now() - partida.desde) / 1000));
    $('tiempo').textContent = `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}`;
    $('tiempo').classList.toggle('poco', quedan <= 10);
    if (!quedan) cerrar(false);
  }
  function cerrar(dijoStop) {
    Sala.cerrar(partida, dijoStop);
    enlace.sincronizar();
  }

  // ---- Votación y resultados ----
  function crear(etiqueta, texto, clase = '') {
    const e = document.createElement(etiqueta);
    e.textContent = texto;
    e.className = clase;
    return e;
  }
  const mayuscula = x => x[0].toUpperCase() + x.slice(1);
  function detalle(g, conPuntos, categoria) {
    const partes = [nombres(g.autores)];
    if (g.estado === 'letra') partes.push(`no empieza por ${acta().letra}`);
    else if (g.autores.length > 1) partes.push('repetida');
    if (g.estado !== 'letra' && Juego.enRepertorio(categoria, g.clave)) partes.push('en el repertorio');
    if (conPuntos && g.contra) partes.push(`${g.contra} de ${g.jurado} en contra`);
    return partes.join(' · ');
  }
  function pintarRevision(conPuntos) {
    const p = partida, enviado = Boolean(acta().votos[yo()]);
    const datos = Sala.revisar(p, p.sala.ronda);
    // Solo se rehace si cambió algo, para no quitar el foco del botón.
    const id = JSON.stringify([p.sala.ronda, conPuntos, enviado, datos]);
    if (revisionPintada === id) return;
    revisionPintada = id;
    $('revision').replaceChildren(...datos.map(({ grupos, vacias }, i) => {
      const c = p.categorias[i], caja = document.createElement('section');
      caja.append(crear('h2', Juego.CATEGORIAS[c]));
      for (const g of grupos) {
        const fila = crear('div', '', 'palabra'), texto = crear('span', ''), voto = `${c}:${g.clave}`;
        if (g.estado === 'letra' || (conPuntos && g.estado === 'rechazada')) fila.classList.add('nula');
        texto.append(crear('strong', g.palabra), crear('small', detalle(g, conPuntos, c)));
        fila.append(texto);
        if (conPuntos) fila.append(crear('b', g.puntos));
        else if (g.estado !== 'letra' && !g.autores.includes(yo())) {
          const boton = crear('button', 'No vale');
          boton.setAttribute('aria-label', `No vale ${g.palabra}`);
          boton.setAttribute('aria-pressed', p.rechazo.includes(voto));
          boton.setAttribute('aria-disabled', enviado);
          boton.onclick = () => {
            if (acta().votos[yo()] || partida.fase !== 'votar') return;
            const lista = partida.rechazo, k = lista.indexOf(voto);
            if (k < 0) lista.push(voto); else lista.splice(k, 1);
            boton.setAttribute('aria-pressed', k < 0);
            guardar();
          };
          fila.append(boton);
        }
        caja.append(fila);
      }
      if (vacias.length) {
        const ejemplo = conPuntos && Juego.ejemplo(c, acta().letra, grupos.map(g => g.clave), p.sala.ronda);
        caja.append(crear('p', `Sin respuesta: ${nombres(vacias)}.${ejemplo ? ` Servía: ${mayuscula(ejemplo)}.` : ''}`, 'vacias'));
      }
      return caja;
    }));
  }

  // ---- Pantalla ----
  function quienDijoStop() {
    const dijeron = acta().stop.flatMap((x, j) => x ? [j] : []);
    return !dijeron.length ? 'Se acabó el tiempo.' : dijeron.includes(yo()) ? '¡Dijiste Stop!' : `¡${nombres(dijeron)} dijo Stop!`;
  }
  function textoEstado() {
    const p = partida, faltan = Sala.pendientes(p).filter(j => j !== yo());
    if (Sala.estoyFuera(p)) return 'La sala siguió sin ti porque se perdió tu conexión. Puedes entrar a otra desde el menú.';
    const esperando = faltan.length ? `${faltan.length > 1 ? 'Faltan' : 'Falta'} ${nombres(faltan)}.` : '';
    switch (p.fase) {
      case 'espera': return yo() < 0 ? '' : 'La partida empieza cuando estén todos.';
      case 'inicio': return '¿Listo? La primera letra sale cuando todos toquen el botón.';
      case 'lista': return `Preparado. ${esperando || 'Sacando la letra…'}`;
      case 'escribir': return 'Llena toda la hoja para poder decir ¡Stop!';
      case 'cerrada': return `Se acabó. Reuniendo las hojas. ${esperando}`;
      case 'votar': {
        return acta().votos[yo()] ? `Votos enviados. ${esperando}` : 'Marca las palabras que no valen y envía tus votos.';
      }
      case 'resultado': return `Van ${p.sala.ronda - Sala.primera(p) + 1} de ${p.rondas} letras.`;
      default: {
        const g = p.ganadores;
        return g.length > 1 ? `¡Empate entre ${nombres(g)}!` : g[0] === yo() ? '¡Ganaste!' : `¡Ganó ${nombreDe(g[0])}!`;
      }
    }
  }
  const ACCIONES = {
    inicio: ['Listo', () => Sala.nuevaRonda(partida)],
    escribir: ['¡Stop!', () => { if (hojaLlena()) Sala.cerrar(partida, true); }],
    votar: ['Enviar votos', () => Sala.votar(partida)],
    resultado: ['Siguiente letra', () => Sala.nuevaRonda(partida)],
    fin: ['Revancha', () => Sala.nuevaRonda(partida)],
  };

  function pintar() {
    const p = partida, { fase } = p, conPuntos = ['resultado', 'fin'].includes(fase), fuera = Sala.estoyFuera(p);
    const estado = textoEstado(), conLetra = acta() && fase !== 'lista';
    enlace.pintar();
    $('marcador').textContent = `Sala ${p.sala.codigo}`;
    $('estado').textContent = estado;
    $('estado').hidden = !estado;

    $('letra').hidden = !conLetra;
    $('valor-letra').textContent = conLetra ? acta().letra : '';
    $('tiempo').hidden = fase !== 'escribir';
    $('escribir').hidden = fase !== 'escribir';
    $('revision').hidden = !(fase === 'votar' || conPuntos);
    $('previa').hidden = Boolean(conLetra) && !['cerrada', 'votar'].includes(fase);
    $('partida').classList.toggle('escribiendo', fase === 'escribir');
    // Al cambiar de fase, la hoja nueva se ve desde arriba.
    if (fase !== fasePintada) { fasePintada = fase; scrollTo(0, 0); }
    $('previa').textContent = fase === 'votar' ? quienDijoStop() : fase === 'cerrada' ? 'Manos arriba, nadie escribe más.' : fase === 'lista' ? 'La letra aparece aquí. ¡Atento!'
      : p.categorias && yo() >= 0 ? `${p.rondas} letras: ${Menu.enumerar(p.categorias.map(c => Juego.CATEGORIAS[c].toLowerCase()))}.` : '';

    const accion = !fuera && !(fase === 'votar' && acta().votos[yo()]) && ACCIONES[fase];
    $('accion').hidden = !accion;
    if (accion) $('accion').textContent = accion[0];
    $('accion').classList.toggle('stop', fase === 'escribir');
    $('accion').setAttribute('aria-disabled', false);
    if (fase === 'escribir') { pintarHoja(); pintarTiempo(); }
    if (fase === 'votar' || conPuntos) pintarRevision(conPuntos);

    // Quien creó la sala puede seguir sin quien se fue y tiene detenida la partida.
    const detenidos = p.sala.anfitrion && Sala.activos(p).length > 2 ? Sala.pendientes(p).filter(j => enlace.ausentes().includes(j)) : [];
    $('sin').replaceChildren(...detenidos.map(j => {
      const b = crear('button', `Seguir sin ${nombreDe(j)}`, 'suave');
      b.onclick = () => { Sala.seguirSin(partida, j); enlace.sincronizar(); };
      return b;
    }));

    $('puntos').hidden = p.sala.ronda < 1;
    if (p.sala.ronda >= 1) {
      const { total, ronda } = Sala.puntos(p), activos = Sala.activos(p);
      Menu.pintarTarjetas(total.map((puntos, j) => ({ nombre: nombreDe(j), puntos,
        detalle: !activos.includes(j) ? 'Se fue' : conPuntos ? `+${ronda[j]} con la ${acta().letra}` : '',
        activa: p.ganadores.includes(j) })));
    }
    $('final').hidden = fase !== 'fin' && !fuera;
  }

  setInterval(pintarTiempo, 250);
  $('accion').onclick = () => {
    const accion = ACCIONES[partida.fase];
    if (!accion || $('accion').getAttribute('aria-disabled') === 'true') return;
    accion[1]();
    enlace.sincronizar();
  };
  // Enter pasa a la siguiente palabra; nunca dice Stop por accidente.
  $('escribir').onsubmit = e => e.preventDefault();
  $('escribir').onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const campos = [...$('escribir').querySelectorAll('input')];
    campos[(campos.indexOf(e.target) + 1) % campos.length].focus();
  };
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;

  const elegidas = () => [...document.querySelectorAll('[name=categoria]:checked')].map(e => e.value);
  $('sorpresa').onclick = () => {
    const ocho = Palabras.mezclar(Object.keys(Juego.CATEGORIAS)).slice(0, 8);
    for (const e of document.getElementsByName('categoria')) e.checked = ocho.includes(e.value);
    $('aviso-categorias').textContent = '';
  };
  $('categorias').onchange = () => { $('aviso-categorias').textContent = ''; };
  Menu.iniciar({
    alElegir: o => {
      const numero = nombre => Number(document.querySelector(`[name=${nombre}]:checked`).value);
      if (o.anfitrion && elegidas().length < 3) {
        $('aviso-categorias').textContent = 'Elige al menos 3 categorías.';
        return;
      }
      partida = Sala.crear({ ...o, rondas: numero('rondas'), tiempo: numero('tiempo'), categorias: elegidas() });
      guardar();
      mostrarPartida();
    },
    alEntrar: codigo => {
      if (codigo && partida?.sala.codigo !== codigo) {
        Menu.proponerCodigo(codigo);
        mostrarInicio();
      } else if (partida) mostrarPartida();
      else mostrarInicio();
    },
  });
  $('config').addEventListener('change', e => { if (e.target.type === 'radio') ajustarFormulario(); });
}
