// Interfaz que comparten los juegos que usan comun/sala-anfitrion.js: formulario,
// guardado, conexión, reloj, máquinas y botones del final.
//
// Cada juego aporta:
//   juego                             nombre del canal en línea y de lo guardado
//   leerOpciones(modo) → opciones, o null si falta corregir algo
//   leerPropio(modo)                  (opcional) dato propio que se envía al entrar a la sala
//   ajustar(modo)                     (opcional) cuando cambia el formulario
//   pintar(mesa, partida)             con la mesa visible, que es null si faltan jugadores
//   estado(mesa, partida) → texto
//   alAbrir()                         (opcional) antes de mostrar la partida
//   cada                              (opcional) milisegundos entre revisiones del reloj
//   alSalir()                         (opcional) al mostrar el menú
//   alDirecto(m)                      (opcional) lo que otro jugador envió solo a este
//   textoRevancha(mesa, partida)     (opcional) otro texto para el botón del final
//   alSuelto(m)                       (opcional) datos sueltos de otro jugador
// y, si se puede contra la máquina, Juego.jugarMaquina(mesa, j, nivel) y Juego.ESPERA[nivel].
// Antes se llama a Menu.montar, con las cantidades y los modos.
const AppMesa = ({ juego, leerOpciones, leerPropio = () => null, ajustar = () => {}, alAbrir = () => {}, pintar, estado, alSuelto, alDirecto, alSalir = () => {}, textoRevancha, cada = 250 }) => {
  const $ = id => document.getElementById(id);
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };
  let partida = Menu.leer(juego, p => Array.isArray(p.acciones) && p.opciones && Juego.opcionesValidas(p.opciones)
    && (p.modo === 'linea' ? p.sala.oido : p.mesa?.puntos.length === p.jugadores));
  let proximas = []; // cuándo juega cada máquina

  const enlace = Menu.crearEnlace({ juego, partida: () => partida, Sala, alSuelto, alDirecto,
    alCambiar: () => { guardar(); pintarTodo(); },
    pintar: () => pintarTodo() });
  const guardar = () => Menu.guardar(juego, partida);
  const enLinea = () => partida.modo === 'linea';
  const yo = () => Sala.yo(partida);
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());

  // Tras un cambio hecho en este dispositivo.
  function actualizar() {
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintarTodo();
  }
  function hacer(accion, j) {
    Sala.hacer(partida, accion, j);
    actualizar();
  }

  function ajustarFormulario() {
    Menu.ajustarFormulario();
    $('reglas').hidden = $('modo-linea').checked && $('sala-unir').checked; // las decide quien crea la sala
    ajustar(document.querySelector('[name=modo]:checked').value);
  }
  function mostrarInicio() {
    alSalir();
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (!enLinea() && partida.mesa.fase === 'fin');
    ajustarFormulario();
  }
  function mostrarPartida() {
    proximas = [];
    alAbrir();
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) enlace.conectar();
    pintarTodo();
    scrollTo(0, 0);
  }

  function pintarTodo() {
    const p = partida, mesa = Sala.ver(p), fin = mesa?.fase === 'fin';
    enlace.pintar();
    $('marcador').textContent = enLinea() ? `Sala ${p.sala.codigo}` : p.modo === 'maquina' && p.jugadores > 1 ? `Nivel ${NIVELES[p.nivel]}` : '';
    pintar(mesa, p);
    const texto = !mesa ? (enLinea() && yo() >= 0 ? 'La partida empieza sola cuando estén todos.' : '')
      : mesa.fase === 'previa' ? `${p.jugadores > 1 ? '¡Prepárense!' : '¡Prepárate!'} Ya va a empezar.` : estado(mesa, p);
    const espera = fin && !Sala.manda(p) ? ` ${nombreDe(0)} puede empezar ${$('revancha').textContent === 'Otra ronda' ? 'otra ronda' : 'la revancha'}.` : '';
    if ($('estado').textContent !== texto + espera) $('estado').textContent = texto + espera;
    $('estado').hidden = !texto;
    $('final').hidden = !fin;
    $('revancha').hidden = !Sala.manda(p);
    if (p.jugadores === 1 || $('revancha').textContent === 'Jugar otra vez') $('revancha').textContent = p.jugadores === 1 ? 'Jugar otra vez' : 'Revancha';
    if (fin && textoRevancha) $('revancha').textContent = textoRevancha(mesa, p);
    pintarTiempo();
  }
  function pintarTiempo() {
    const hasta = Sala.limite(partida), quedan = Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
    $('tiempo').hidden = !hasta;
    $('tiempo').textContent = quedan > 59 ? `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}` : quedan;
    $('tiempo').classList.toggle('poco', quedan <= 10);
  }

  function moverMaquinas() {
    const espera = () => Date.now() + Juego.ESPERA[partida.nivel] * (0.6 + Math.random() * 0.8);
    for (let j = 1; j < partida.jugadores; j++) {
      const accion = Juego.jugarMaquina(partida.mesa, j, partida.nivel);
      if (!accion) proximas[j] = 0;
      else if (!proximas[j]) proximas[j] = espera();
      else if (Date.now() >= proximas[j]) {
        proximas[j] = espera();
        hacer(accion, j);
      }
    }
  }
  setInterval(() => {
    if (!partida || $('partida').hidden) return;
    if (Sala.latir(partida)) actualizar();
    if (partida.modo === 'maquina') moverMaquinas();
    pintarTiempo();
  }, cada);

  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    Sala.revancha(partida);
    actualizar();
    scrollTo(0, 0);
  };

  return {
    partida: () => partida, yo, nombreDe, hacer, guardar, actualizar, enlace, pintar: pintarTodo,
    nombres: lista => Menu.enumerar(lista.map(nombreDe)),
    // Texto del final, con empates.
    ganador: ({ ganadores: g }) => g.length > 1 ? `¡Empate entre ${Menu.enumerar(g.map(nombreDe))}!` : g[0] === yo() ? '¡Ganaste!' : `¡Ganó ${nombreDe(g[0])}!`,
    iniciar() {
      Menu.iniciar({
        alElegir: o => {
          const opciones = leerOpciones(o.modo);
          if (!opciones) return;
          partida = Sala.crear({ ...o, opciones, propio: leerPropio(o.modo) });
          guardar();
          mostrarPartida();
        },
        alEntrar: codigo => {
          if (codigo && partida?.sala?.codigo !== codigo) {
            Menu.proponerCodigo(codigo);
            mostrarInicio();
          } else if (partida && (enLinea() || partida.mesa.fase !== 'fin')) mostrarPartida();
          else mostrarInicio();
        },
      });
      $('config').addEventListener('change', e => { if (e.target.type === 'radio') ajustarFormulario(); });
    },
  };
};
