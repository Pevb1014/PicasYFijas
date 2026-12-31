// Guarda las grabaciones en este dispositivo y las pasa a los demás por partes.
// No toca la página ni la red: envía con las funciones que recibe.
//
// Quien necesita una grabación la pide a quien la tiene, y repite el pedido con las
// partes que falten; así no importa que se pierdan mensajes. Quien la tiene solo la
// entrega si puedeDar(id, clave) lo permite.
const Entregas = (() => {
  const TROZO = 8000, REINTENTO = 1500, MAXIMO = 120000; // en letras de base64

  return ({ enviarA, emitir, puedeDar, almacen = null, prefijo = 'telefono-roto/audio/', ahora = Date.now }) => {
    const enMemoria = new Map(), llegando = new Map(), cola = new Map();

    const leer = id => {
      if (!enMemoria.has(id)) {
        let t = null;
        try { t = almacen?.getItem(prefijo + id); } catch { /* no hay copia */ }
        if (!t) return null;
        enMemoria.set(id, t);
      }
      return enMemoria.get(id);
    };
    // La copia en sessionStorage permite recargar la página; se va al cerrar la pestaña.
    function poner(id, texto) {
      enMemoria.set(id, texto);
      llegando.delete(id);
      try { almacen?.setItem(prefijo + id, texto); } catch { /* queda solo en memoria */ }
    }
    // Borra todo, salvo lo de la ronda `marca` si se indica.
    function borrar(marca = null) {
      const sobra = id => marca === null || !id.startsWith(`${marca}-`);
      for (const m of [enMemoria, llegando]) for (const id of [...m.keys()]) if (sobra(id)) m.delete(id);
      for (const [k, { id }] of [...cola]) if (sobra(id)) cola.delete(k);
      try {
        for (const k of Object.keys(almacen || {})) if (k.startsWith(prefijo) && sobra(k.slice(prefijo.length))) almacen.removeItem(k);
      } catch { /* nada guardado */ }
    }

    const partes = largo => Math.ceil(largo / TROZO);
    const encolar = (para, id, i) => cola.set(`${para}/${id}/${i}`, { para, id, i });

    // Pide lo que falte de una grabación. Se llama seguido; ella decide cuándo insistir.
    function querer(id, largo, fuentes) {
      if (leer(id) || !fuentes.length || !(largo > 0 && largo <= MAXIMO)) return;
      const x = llegando.get(id) || { largo, trozos: Array(partes(largo)).fill(null), ultima: -Infinity, intento: 0 };
      llegando.set(id, x);
      if (ahora() - x.ultima < REINTENTO) return;
      x.ultima = ahora();
      enviarA(fuentes[x.intento++ % fuentes.length], { t: 'pide', id, faltan: x.trozos.flatMap((t, i) => t === null ? [i] : []) });
    }
    // Espera una grabación que otro va a emitir, sin pedirla todavía.
    function esperar(id, largo) {
      if (!leer(id) && !llegando.has(id) && largo > 0 && largo <= MAXIMO) llegando.set(id, { largo, trozos: Array(partes(largo)).fill(null), ultima: ahora() + 2500, intento: 0 });
    }
    function repartir(id) {
      const t = leer(id);
      if (t) for (let i = 0; i < partes(t.length); i++) encolar('', id, i);
    }

    // Devuelve si con este mensaje se completó una grabación.
    function recibir(m) {
      if (typeof m.id !== 'string') return false;
      if (m.t === 'pide') {
        const t = leer(m.id);
        if (t && Array.isArray(m.faltan) && puedeDar(m.id, m.clave)) {
          for (const i of m.faltan) if (Number.isInteger(i) && i >= 0 && i < partes(t.length)) encolar(m.clave, m.id, i);
        }
        return false;
      }
      const x = llegando.get(m.id);
      if (m.t !== 'parte' || !x || !(m.i in x.trozos) || x.trozos[m.i] !== null) return false;
      const mide = Math.min(TROZO, x.largo - m.i * TROZO);
      if (typeof m.datos !== 'string' || m.datos.length !== mide || !/^[A-Za-z0-9+/]*=*$/.test(m.datos)) return false;
      x.trozos[m.i] = m.datos;
      x.ultima = ahora();
      if (x.trozos.includes(null)) return false;
      poner(m.id, x.trozos.join(''));
      return true;
    }
    // Envía una parte por llamada, para no saturar los servidores.
    function latir() {
      const [k, x] = cola.entries().next().value || [];
      if (!k) return;
      cola.delete(k);
      const t = leer(x.id);
      if (!t) return;
      const m = { t: 'parte', id: x.id, i: x.i, datos: t.slice(x.i * TROZO, (x.i + 1) * TROZO) };
      if (x.para) enviarA(x.para, m); else emitir(m);
    }

    return { leer, poner, borrar, querer, esperar, repartir, recibir, latir };
  };
})();
if (typeof module !== 'undefined') module.exports = Entregas;
