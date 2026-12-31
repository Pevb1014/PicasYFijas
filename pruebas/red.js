// Red simulada para probar los protocolos: guarda el último estado de cada jugador
// y puede perder mensajes.
module.exports = function red(Sala, partidas, perder = () => false) {
  const ultimos = partidas.map(() => ({}));
  const pasar = (de, a) => {
    if (de === a || perder(de, a)) return;
    const m = JSON.parse(JSON.stringify(Sala.publico(partidas[de])));
    if (Sala.presentar(partidas[a], m)) ultimos[a][m.clave] = m;
    Sala.avanzar(partidas[a], ultimos[a]);
  };
  return {
    ultimos,
    pasar,
    repartir(veces = 4) {
      for (let v = 0; v < veces; v++) partidas.forEach((_, de) => partidas.forEach((_, a) => pasar(de, a)));
      partidas.forEach((p, i) => Sala.avanzar(p, ultimos[i]));
    },
  };
};
