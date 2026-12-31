// Piezas de interfaz que comparten todos los juegos: formulario de inicio,
// guardado de la partida, invitación y conexión de la sala.
//
// La página necesita un <form id="config"> con <div id="opciones"> y un botón
// #empezar, y en la partida los elementos vacíos #invitacion y #conexion.
const Menu = (() => {
  const $ = id => document.getElementById(id);
  const NOMBRE = 'juegos-de-cuaderno/nombre';

  const radios = (nombre, opciones, marcada) => `<div class="opciones">${opciones.map(([valor, texto]) =>
    `<label><input type="radio" name="${nombre}" id="${nombre}-${valor}" value="${valor}"${valor === marcada ? ' checked' : ''}><span>${texto}</span></label>`).join('')}</div>`;

  const MODOS = [['linea', 'En línea'], ['maquina', 'Con la máquina'], ['local', 'Multijugador local']];

  // cantidades: cuántos pueden jugar. Lo que no deja elegir nada, no se muestra.
  // porModo limita las cantidades de algún modo; una sola persona solo puede jugar en 'maquina'.
  let limites = {};
  function montar({ cantidades, modos = ['linea', 'maquina', 'local'], porModo = {} }) {
    limites = porModo;
    $('opciones').innerHTML = `
      <fieldset${modos.length < 2 ? ' hidden' : ''}><legend>¿Cómo juegas?</legend>
        ${radios('modo', MODOS.filter(([m]) => modos.includes(m)).map(([m, texto]) => [m, m !== 'maquina' || cantidades[0] > 1 ? texto : porModo.maquina?.length === 1 ? 'Solo' : 'Solo o con la máquina']), modos.includes('maquina') ? 'maquina' : modos[0])}</fieldset>
      <fieldset id="en-linea" hidden><legend>Sala</legend>
        ${radios('sala', [['crear', 'Crear sala'], ['unir', 'Tengo un código']], 'crear')}
        <p class="nota" id="ayuda-linea" role="status"></p>
        <input id="codigo" maxlength="10" placeholder="Código recibido" aria-label="Código de sala que recibiste" autocomplete="off" autocapitalize="characters" spellcheck="false"></fieldset>
      <fieldset id="cantidad"><legend>Jugadores en total</legend>
        ${radios('jugadores', cantidades.map(n => [n, n]), cantidades[0])}</fieldset>
      <fieldset id="niveles"><legend>Nivel</legend>
        ${radios('nivel', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], 'normal')}</fieldset>
      <fieldset><legend id="titulo-nombres"></legend><div id="nombres">
        ${Array.from({ length: Math.max(...cantidades) }, (_, i) => i + 1).map(n => `<input id="nombre-${n}" maxlength="12" aria-label="Nombre del jugador ${n}" autocomplete="off">`).join('')}</div></fieldset>`;
    $('invitacion').innerHTML = `
      <p>Código de sala: <strong id="codigo-sala"></strong></p>
      <button id="copiar" class="grande">Copiar enlace</button>
      <input id="enlace" readonly aria-label="Enlace de invitación">`;
    try { $('nombre-1').value = localStorage.getItem(NOMBRE) || ''; } catch { /* sin nombre recordado */ }
  }

  const elegido = nombre => document.querySelector(`[name=${nombre}]:checked`).value;

  // La partida en línea se guarda por pestaña, para poder abrir varias en un mismo navegador.
  function leer(clave, esSana) {
    for (const almacen of ['sessionStorage', 'localStorage']) {
      try {
        const p = JSON.parse(window[almacen].getItem(clave));
        if (p && ['maquina', 'local', 'linea'].includes(p.modo) && Array.isArray(p.nombres) && Array.isArray(p.victorias)
          && p.jugadores >= (p.modo === 'maquina' ? 1 : 2) && (p.modo !== 'linea' || p.sala.asientos) && esSana(p)) return p;
      } catch { /* no hay partida o está dañada */ }
    }
    return null;
  }
  function guardar(clave, p) {
    try {
      if (p.modo === 'linea') return sessionStorage.setItem(clave, JSON.stringify(p));
      sessionStorage.removeItem(clave);
      localStorage.setItem(clave, JSON.stringify(p));
    } catch { /* se juega igual sin guardar */ }
  }

  function ajustarFormulario() {
    const modo = elegido('modo'), linea = modo === 'linea', unir = linea && $('sala-unir').checked;
    const cuantos = [...document.getElementsByName('jugadores')], sirven = cuantos.filter(e => !limites[modo] || limites[modo].includes(Number(e.value)));
    for (const e of cuantos) e.parentElement.hidden = !sirven.includes(e);
    if (!sirven.some(e => e.checked)) sirven[0].checked = true;
    const nombres = modo === 'local' ? Number(elegido('jugadores')) : 1;
    $('en-linea').hidden = !linea;
    $('codigo').hidden = !unir;
    $('cantidad').hidden = unir || sirven.length < 2; // en línea, lo decide quien crea la sala
    $('niveles').hidden = modo !== 'maquina' || elegido('jugadores') === '1';
    $('titulo-nombres').textContent = nombres > 1 ? 'Nombres' : 'Tu nombre';
    [...$('nombres').children].forEach((e, i) => {
      e.hidden = i >= nombres;
      e.placeholder = nombres > 1 ? `Jugador ${i + 1}` : 'Opcional';
    });
    $('empezar').textContent = !linea ? 'Nueva partida' : unir ? 'Unirme a la sala' : 'Crear sala';
    avisar(unir ? 'Escribe el código que te envió quien creó la sala.'
      : 'Al crearla recibes un enlace y un código para enviarles a los demás.');
  }
  function avisar(texto, esError = false) {
    $('ayuda-linea').textContent = texto;
    $('ayuda-linea').classList.toggle('error', esError);
  }

  // Devuelve lo elegido, o null si falta corregir algo.
  function leerFormulario() {
    const modo = elegido('modo'), jugadores = Number(elegido('jugadores')), nombre = $('nombre-1').value.trim();
    try { localStorage.setItem(NOMBRE, nombre); } catch { /* no se recuerda */ }
    if (modo === 'local') return { modo, jugadores, nivel: '',
      nombres: Array.from({ length: jugadores }, (_, i) => $(`nombre-${i + 1}`).value.trim() || `Jugador ${i + 1}`) };
    if (modo === 'maquina') return { modo, jugadores, nivel: elegido('nivel'),
      nombres: [nombre, ...Array.from({ length: jugadores - 1 }, (_, i) => jugadores === 2 ? 'Máquina' : `Máquina ${i + 1}`)] };

    const unir = $('sala-unir').checked, codigo = unir ? Codigos.limpiar($('codigo').value) : Codigos.nuevo();
    if (!Codigos.valido(codigo)) {
      avisar('Ese código no es válido. Los códigos los genera el juego y tienen 6 letras y números. Si no tienes uno, elige "Crear sala".', true);
      $('codigo').focus();
      return null;
    }
    if (!window.crypto?.subtle) {
      avisar('Para jugar en línea, abre el juego desde una dirección https.', true);
      return null;
    }
    $('codigo').value = '';
    return { modo, codigo, anfitrion: !unir, nombre, jugadores };
  }

  const base = () => location.href.split('#')[0];

  // alElegir(opciones) recibe lo que devuelve leerFormulario.
  // alEntrar(codigo) recibe el código del enlace de invitación, o ''.
  function iniciar({ alElegir, alEntrar }) {
    // Un campo de texto avisa `change` justo al tocar el botón: reaccionar ahí lo movería bajo el dedo.
    $('config').onchange = e => { if (e.target.type === 'radio') ajustarFormulario(); };
    $('codigo').oninput = ajustarFormulario;
    $('config').onsubmit = e => {
      e.preventDefault();
      const opciones = leerFormulario();
      if (!opciones) return;
      history.replaceState(null, '', base());
      alElegir(opciones);
    };
    $('copiar').onclick = async () => {
      try {
        await navigator.clipboard.writeText($('enlace').value);
        $('copiar').textContent = 'Enlace copiado';
        setTimeout(() => { $('copiar').textContent = 'Copiar enlace'; }, 2000);
      } catch { $('enlace').select(); }
    };
    $('enlace').onfocus = () => $('enlace').select();
    const entrar = () => alEntrar(/^#sala-/.test(location.hash) ? Codigos.limpiar(location.hash.slice(6)) : '');
    window.addEventListener('hashchange', entrar);
    entrar();
  }

  function proponerCodigo(codigo) {
    $('modo-linea').checked = true;
    $('sala-unir').checked = true;
    $('codigo').value = codigo;
  }

  const enumerar = lista => lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}`;

  // Une la partida con la red. `Sala` es el protocolo del juego:
  //   publico(p), presentar(p, mensaje) → si pertenece, avanzar(p, ultimos).
  // ultimos[clave] es el último estado recibido de cada jugador.
  // Si existe Sala.callar(p) y da verdadero, los cambios que llegan de otros no se contestan.
  // alCambiar() se llama cuando hay que guardar y volver a pintar.
  function crearEnlace({ juego, partida, Sala, alCambiar, pintar, alSuelto, alDirecto }) {
    let conexion = null, ultimos = {}, texto = '';

    function situacion() {
      const s = partida()?.sala;
      if (!s || !conexion) return '';
      const larga = conexion.esperaLarga();
      if (s.llena) return 'Esta sala ya está completa. Vuelve al menú y crea otra.';
      if (!conexion.hayServidor()) return larga ? 'No logro conectar. Revisa tu internet. Sigo intentando…' : 'Conectando…';
      if (Asientos.yo(s) < 0) return larga
        ? 'No hay ninguna sala abierta con ese código. Quien la creó debe tener la página abierta. Si nadie la ha creado, vuelve al menú y elige "Crear sala". Sigo buscando…'
        : 'Entrando a la sala…';
      if (!Asientos.completa(s)) {
        const otros = Asientos.nombres(s).filter((_, i) => i !== Asientos.yo(s));
        return `Hay ${s.asientos.length} de ${s.jugadores} jugadores${otros.length ? `: tú y ${enumerar(otros)}` : ''}. Deja esta página abierta mientras entran los demás.`;
      }
      const ausentes = enlace.ausentes().map(j => Asientos.nombres(s)[j]);
      return ausentes.length ? `No recibo señal de ${enumerar(ausentes)}. Debe tener esta partida abierta en pantalla. Sigo intentando…` : '';
    }

    function aplicar(cambio, propio) {
      const p = partida(), antes = JSON.stringify(p);
      const pertenece = cambio ? cambio(p) : true;
      Sala.avanzar(p, ultimos);
      if (!propio && JSON.stringify(p) === antes) return pertenece;
      alCambiar();
      if (conexion && (propio || !Sala.callar?.(p))) conexion.enviar();
      return pertenece;
    }

    const enlace = {
      conectar() {
        enlace.desconectar();
        const s = partida().sala;
        conexion = Conexion.abrir({ juego, codigo: s.codigo,
          estado: () => Sala.publico(partida()),
          // `fuera` marca los asientos con los que ya no se cuenta.
          otros: () => s.asientos.filter((a, j) => a.clave !== s.clave && !s.fuera?.[j]).map(a => a.clave),
          alSuelto, alDirecto,
          alLatir: () => { if (situacion() !== texto) pintar(); },
          alMensaje: m => aplicar(p => {
            const pertenece = Sala.presentar(p, m);
            if (pertenece) ultimos[m.clave] = m;
            return pertenece;
          }) });
      },
      desconectar() {
        if (conexion) conexion.cerrar();
        conexion = null; ultimos = {}; texto = '';
      },
      // Asientos de quienes no dan señal hace rato.
      ausentes() {
        const s = partida()?.sala;
        return s && conexion ? conexion.ausentes().map(c => s.asientos.findIndex(a => a.clave === c)) : [];
      },
      enviarSuelto: m => { if (conexion) conexion.enviarSuelto(m); },
      enviarA: (clave, m) => { if (conexion) conexion.enviarA(clave, m); },
      // Tras un cambio hecho en este dispositivo.
      sincronizar: () => aplicar(null, true),
      // Muestra la invitación y los avisos de conexión. Sin sala, los oculta.
      pintar() {
        const s = partida()?.sala;
        const invitar = Boolean(s && s.anfitrion && !Asientos.completa(s));
        $('invitacion').hidden = !invitar;
        if (invitar) {
          $('codigo-sala').textContent = s.codigo;
          $('enlace').value = `${base()}#sala-${s.codigo}`;
        }
        texto = situacion();
        $('conexion').hidden = !texto;
        $('conexion').textContent = texto;
      },
    };
    return enlace;
  }

  // Nombre visible: el propio lleva "(tú)", y sin nombre es solo "Tú".
  const nombreDe = (nombres, j, yo) => j !== yo ? nombres[j] || `Jugador ${j + 1}`
    : nombres[j] && !/^Jugador \d$/.test(nombres[j]) ? `${nombres[j]} (tú)` : 'Tú';

  // Una tarjeta por jugador, con su color. filas: [{ nombre, detalle, puntos, activa }]
  function pintarTarjetas(filas) {
    $('puntos').replaceChildren(...filas.map(({ nombre, detalle = '', puntos, activa }, j) => {
      const fila = document.createElement('p'), izquierda = document.createElement('span'), menor = document.createElement('small'), valor = document.createElement('b');
      izquierda.textContent = nombre;
      menor.textContent = detalle;
      izquierda.append(menor);
      valor.textContent = puntos;
      fila.className = `j${j}${activa ? ' activa' : ''}`;
      fila.append(izquierda, valor);
      return fila;
    }));
  }

  return { pintarTarjetas, montar, leer, guardar, iniciar, ajustarFormulario, proponerCodigo, crearEnlace, enumerar, nombreDe };
})();
