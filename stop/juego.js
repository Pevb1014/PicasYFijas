// Reglas de Stop: letras, categorías y puntos. No toca la página.
const Juego = (() => {
  const P = typeof Palabras !== 'undefined' ? Palabras : require('../comun/palabras.js');
  const CATEGORIAS = { nombre: 'Nombre', apellido: 'Apellido', ciudad: 'Ciudad', pais: 'País', animal: 'Animal', fruta: 'Fruta',
    color: 'Color', cosa: 'Cosa', comida: 'Comida', profesion: 'Profesión', marca: 'Marca', pelicula: 'Película o serie',
    flor: 'Flor o planta', cuerpo: 'Parte del cuerpo', deporte: 'Deporte o juego', musica: 'Música o instrumento', ropa: 'Ropa o accesorio', transporte: 'Transporte',
    casa: 'Algo de la casa', colegio: 'Algo del colegio', tecnologia: 'Tecnología', cantante: 'Cantante o grupo', famoso: 'Famoso o personaje' };
  // Temas del repertorio (comun/palabras.js) que sirven para cada categoría. Marca, película,
  // cantante y famoso no tienen: esas solo se deciden por votación.
  const TEMAS = { nombre: ['nombres'], apellido: ['apellidos'], ciudad: ['ciudades'], pais: ['paises'], animal: ['animales'], fruta: ['frutas'], color: ['colores'],
    cosa: ['casa', 'colegio', 'ropa', 'tecnologia', 'transporte'], comida: ['comida', 'frutas'], profesion: ['profesiones'], flor: ['plantas'], cuerpo: ['cuerpo'],
    deporte: ['deportes'], musica: ['musica'], ropa: ['ropa'], transporte: ['transporte'], casa: ['casa'], colegio: ['colegio'], tecnologia: ['tecnologia'] };
  const LETRAS = 'ABCDEFGHIJLMNOPRSTUV'; // sin las que casi no tienen palabras
  const LARGO = 30, UNICA = 100, REPETIDA = 50;

  const nuevaLetra = (usadas, azar = Math.random) => {
    const libres = [...LETRAS].filter(l => !usadas.includes(l));
    return libres[Math.floor(azar() * libres.length)];
  };

  // Minúsculas, sin tildes (la ñ se conserva) ni signos, para comparar palabras.
  const normalizar = texto => String(texto).toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zñ0-9 ]/g, ' ').replace(/ +/g, ' ').trim();
  const sinArticulo = clave => clave.replace(/^(el|la|los|las) (?=.)/, '');
  const vacia = texto => normalizar(texto).length < 2;
  // "La Habana" sirve tanto con L como con H.
  const empiezaPor = (texto, letra) => [normalizar(texto), sinArticulo(normalizar(texto))].some(c => c.startsWith(letra.toLowerCase()));

  // Revisa una categoría. respuestas[j] es la palabra del jugador j, o null si no participa.
  // votos[j] son las claves que ese jugador rechaza. Las palabras iguales forman un
  // grupo, y se rechaza si está en contra más de la mitad de quienes no la escribieron.
  function calificar(letra, respuestas, votos) {
    const grupos = new Map(), vacias = [];
    respuestas.forEach((palabra, j) => {
      if (palabra === null) return;
      if (vacia(palabra)) return vacias.push(j);
      const clave = sinArticulo(normalizar(palabra));
      if (!grupos.has(clave)) grupos.set(clave, { clave, palabra: palabra.trim(), autores: [] });
      grupos.get(clave).autores.push(j);
    });
    return { vacias, grupos: [...grupos.values()].map(g => {
      const jurado = respuestas.flatMap((x, j) => x !== null && !g.autores.includes(j) ? [j] : []);
      const contra = jurado.filter(j => votos[j]?.includes(g.clave)).length;
      const estado = !empiezaPor(g.palabra, letra) ? 'letra' : contra > jurado.length / 2 ? 'rechazada' : 'vale';
      return { ...g, contra, jurado: jurado.length, estado, puntos: estado !== 'vale' ? 0 : g.autores.length > 1 ? REPETIDA : UNICA };
    }) };
  }

  // El repertorio ayuda a votar, pero no decide: hay palabras buenas que no están.
  const repertorio = categoria => (TEMAS[categoria] || []).flatMap(P.lista);
  const enRepertorio = (categoria, clave) => repertorio(categoria).some(x => sinArticulo(normalizar(x)) === clave);
  // Una palabra que servía, sin repetir las que escribieron. `cual` elige siempre la misma en todos los dispositivos.
  function ejemplo(categoria, letra, usadas, cual) {
    const sirven = repertorio(categoria).filter(x => normalizar(x).startsWith(letra.toLowerCase()) && !usadas.includes(sinArticulo(normalizar(x))));
    return sirven.length ? sirven[cual % sirven.length] : '';
  }

  return { enRepertorio, ejemplo, CATEGORIAS, LETRAS, LARGO, nuevaLetra, normalizar, vacia, empiezaPor, calificar };
})();
if (typeof module !== 'undefined') module.exports = Juego;
