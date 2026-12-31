// Palabras por tema, para los juegos que las necesitan. No toca la página.
const Palabras = (() => {
  const TEMAS = {
    animales: ['Animales', 'perro,gato,caballo,vaca,oveja,conejo,ratón,elefante,jirafa,león,tigre,mono,oso,zorro,lobo,ballena,delfín,tiburón,pulpo,cangrejo,tortuga,serpiente,cocodrilo,rana,mariposa,abeja,hormiga,araña,caracol,búho,loro,pingüino,gallina,pato,cóndor,colibrí,murciélago,camello,canguro,ardilla,erizo,chigüiro'],
    comida: ['Comida', 'manzana,banano,naranja,limón,piña,sandía,fresa,uva,mango,guayaba,maracuyá,aguacate,tomate,zanahoria,cebolla,papa,mazorca,lechuga,queso,huevo,pan,arepa,empanada,tamal,buñuelo,pizza,hamburguesa,helado,galleta,chocolate,arroz,sopa,café,ensalada,torta,salchicha,patacón,lulo'],
    casa: ['La casa', 'silla,mesa,cama,puerta,ventana,espejo,lámpara,nevera,estufa,cuchara,tenedor,cuchillo,plato,vaso,olla,escoba,balde,almohada,cobija,reloj,televisor,sofá,llave,escalera,cuadro,ducha,cepillo,toalla,jabón,bombillo,cortina,licuadora,plancha,florero'],
    colegio: ['El colegio', 'lápiz,cuaderno,borrador,regla,tijeras,maleta,tablero,libro,pupitre,compás,pegante,colores,mapa,profesora,recreo,lonchera,uniforme,calculadora,biblioteca,diccionario,marcador,campana,examen,tarea,salón,sacapuntas'],
    naturaleza: ['Naturaleza', 'sol,luna,estrella,nube,lluvia,rayo,arcoíris,montaña,volcán,río,playa,isla,desierto,bosque,árbol,flor,hoja,cascada,nieve,viento,cueva,planeta,laguna,semilla,cactus,orquídea,girasol,tormenta,palmera,páramo'],
    transporte: ['Transporte', 'carro,bus,moto,bicicleta,tren,avión,barco,helicóptero,camión,taxi,patineta,submarino,cohete,tractor,ambulancia,velero,globo,canoa,teleférico,semáforo,autopista,aeropuerto,llanta,casco,puente,chiva'],
    cuerpo: ['Cuerpo y ropa', 'mano,pie,ojo,oreja,nariz,boca,diente,rodilla,codo,dedo,cabello,corazón,cerebro,hueso,camisa,pantalón,zapato,media,sombrero,gorra,bufanda,guante,falda,vestido,chaqueta,cinturón,ruana,corbata,gafas,anillo,bota'],
    profesiones: ['Profesiones', 'médico,bombero,policía,cocinero,panadero,carpintero,pintor,músico,cantante,astronauta,piloto,granjero,enfermera,dentista,abogado,ingeniera,mecánico,peluquera,fotógrafo,periodista,arquitecta,payaso,mago,detective,pescador,cartero,futbolista,escritora'],
    deportes: ['Deportes y juegos', 'fútbol,baloncesto,natación,ciclismo,tenis,voleibol,boxeo,patinaje,ajedrez,dominó,parqués,tejo,trompo,yoyo,cometa,canica,balín,balón,raqueta,arquero,medalla,trofeo,gimnasia,atletismo,escalada,surf,rompecabezas,rayuela'],
    paises: ['Países', 'colombia,ecuador,venezuela,perú,brasil,argentina,chile,bolivia,paraguay,uruguay,panamá,méxico,cuba,canadá,españa,francia,italia,alemania,portugal,inglaterra,japón,china,india,egipto,marruecos,australia,rusia,grecia,suiza,noruega,guatemala,honduras'],
    colombia: ['Colombia', 'bogotá,medellín,cali,cartagena,barranquilla,bucaramanga,manizales,pereira,armenia,ibagué,pasto,leticia,tunja,villavicencio,monserrate,guatapé,vallenato,cumbia,ajiaco,bandeja,esmeralda,magdalena,amazonas,carriel,acordeón,joropo,sanandresito,tinto,panela,carnaval'],
  };
  // Más difíciles de dibujar.
  const RETOS = 'cumpleaños,vacaciones,dormir,bailar,nadar,cocinar,llorar,estornudar,trancón,matrimonio,pesadilla,superhéroe,fantasma,tesoro,pirata,castillo,dragón,sirena,robot,extraterrestre,circo,concierto,terremoto,invisible,equilibrio,eco,sombra,columpio,mudanza,fogata,telaraña,paracaídas,espantapájaros,muñeco de nieve,montar en bicicleta,lavar los platos,cepillarse los dientes,casa embrujada,montaña rusa,luna de miel,cámara lenta,dolor de cabeza,perro caliente,control remoto'.split(',');
  // Se pueden dibujar sin escribir su nombre.
  const DIBUJABLES = ['animales', 'comida', 'casa', 'colegio', 'naturaleza', 'transporte', 'cuerpo'];

  const lista = tema => TEMAS[tema][1].split(',');
  const nombre = tema => TEMAS[tema]?.[0] ?? '';
  const temas = Object.keys(TEMAS);

  // Mayúsculas y sin tildes; la ñ se conserva. Lo que no es letra pasa a ser espacio.
  const clave = texto => String(texto ?? '').toUpperCase().normalize('NFD').replace(/N\u0303/g, 'Ñ').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-ZÑ0-9]+/g, ' ').trim();

  const alAzar = (l, azar = Math.random) => l[Math.floor(azar() * l.length)];
  function mezclar(l, azar = Math.random) {
    const r = [...l];
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }
  return { temas, nombre, lista, RETOS, DIBUJABLES, clave, alAzar, mezclar };
})();
if (typeof module !== 'undefined') module.exports = Palabras;
