// Piezas de interfaz que comparten todos los juegos: formulario de inicio,
// guardado de la partida, invitación y conexión de la sala.
// Cada página debe tener los elementos con los id que se usan aquí.
const Menu = (() => {
  const $ = id => document.getElementById(id);

  const TEXTO_CONEXION = {
    conectando: 'Conectando…',
    esperando: 'Esperando a que entre tu oponente. Deja esta página abierta.',
    buscando: 'Entrando a la sala…',
    noexiste: 'No hay ninguna sala abierta con ese código. Quien la creó debe tener la página abierta. Si nadie la ha creado, vuelve al menú y elige "Crear sala". Sigo buscando…',
    perdido: 'Se perdió la conexión con tu oponente. Intento recuperarla…',
    sinservidor: 'No logro conectar. Revisa tu internet. Sigo intentando…',
    llena: 'Esta sala ya tiene dos jugadores. Vuelve al menú y crea otra.',
    incompatible: 'Este navegador no permite jugar en línea. Prueba con otro.',
  };

  // La partida en línea se guarda por pestaña, para poder abrir dos en un mismo navegador.
  function leer(clave, esSana) {
    for (const almacen of ['sessionStorage', 'localStorage']) {
      try {
        const p = JSON.parse(window[almacen].getItem(clave));
        if (p && ['maquina', 'dos', 'linea'].includes(p.modo) && p.nombres.length === 2 && p.victorias.length === 2
          && (p.modo !== 'linea' || p.sala) && esSana(p)) return p;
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
    const linea = $('modo-linea').checked, unir = $('sala-unir').checked;
    $('niveles').hidden = !$('modo-maquina').checked;
    $('nombres').hidden = !$('modo-dos').checked;
    $('en-linea').hidden = !linea;
    $('codigo').hidden = !unir;
    $('empezar').textContent = !linea ? 'Nueva partida' : unir ? 'Unirme a la sala' : 'Crear sala';
    avisar(unir ? 'Escribe el código que te envió quien creó la sala.'
      : 'Al crearla recibes un enlace y un código para enviarle a tu oponente.');
  }
  function avisar(texto, esError = false) {
    $('ayuda-linea').textContent = texto;
    $('ayuda-linea').classList.toggle('error', esError);
  }

  // Devuelve lo elegido, o null si falta corregir algo.
  function leerFormulario() {
    if (!$('modo-linea').checked) {
      const modo = $('modo-dos').checked ? 'dos' : 'maquina';
      return { modo, nivel: document.querySelector('[name=nivel]:checked').value,
        nombres: modo === 'maquina' ? ['Tú', 'Máquina'] : [1, 2].map(n => $(`nombre-${n}`).value.trim() || `Jugador ${n}`) };
    }
    const unir = $('sala-unir').checked, codigo = unir ? Codigos.limpiar($('codigo').value) : Codigos.nuevo();
    if (!Codigos.valido(codigo)) {
      avisar('Ese código no es válido. Los códigos los genera el juego y tienen 6 letras y números. Si no tienes uno, elige "Crear sala".', true);
      $('codigo').focus();
      return null;
    }
    if (!window.Peer || !window.crypto?.subtle) {
      avisar('Para jugar en línea, abre el juego desde una dirección https.', true);
      return null;
    }
    $('codigo').value = '';
    return { modo: 'linea', codigo, anfitrion: !unir,
      nombre: $('nombre-linea').value.trim() || (unir ? 'Invitado' : 'Anfitrión') };
  }

  const base = () => location.href.split('#')[0];

  // alElegir(opciones) recibe lo que devuelve leerFormulario.
  // alEntrar(codigo) recibe el código del enlace de invitación, o ''.
  function iniciar({ alElegir, alEntrar }) {
    $('config').onchange = $('codigo').oninput = ajustarFormulario;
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

  // Une la sala de la partida con la red. `ultimo` es el último estado del rival.
  function crearEnlace({ juego, estado, esRival, alRecibir, pintar }) {
    let conexion = null, situacion = '';
    const enlace = {
      ultimo: null,
      conectar({ codigo, anfitrion }) {
        enlace.desconectar();
        conexion = Conexion.abrir({ juego, codigo, anfitrion, estado,
          alCambiar: s => { situacion = s; pintar(); },
          alMensaje: m => {
            if (!esRival(m)) return false;
            enlace.ultimo = m;
            alRecibir();
          } });
      },
      desconectar() {
        if (conexion) conexion.cerrar();
        conexion = null; situacion = ''; enlace.ultimo = null;
      },
      enviar() { if (conexion) conexion.enviar(); },
      // Muestra la invitación y los avisos de conexión. Sin sala, los oculta.
      pintar(sala) {
        const invitar = Boolean(sala && sala.anfitrion && !sala.rival);
        $('invitacion').hidden = !invitar;
        if (invitar) {
          $('codigo-sala').textContent = sala.codigo;
          $('enlace').value = `${base()}#sala-${sala.codigo}`;
        }
        $('conexion').hidden = !sala || situacion === 'conectado';
        $('conexion').textContent = situacion === 'esperando' && sala?.rival ? TEXTO_CONEXION.perdido : TEXTO_CONEXION[situacion] || '';
      },
    };
    return enlace;
  }

  return { leer, guardar, iniciar, ajustarFormulario, proponerCodigo, crearEnlace };
})();
