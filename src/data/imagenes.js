'use strict';

const path = require('path');

// Mapa de palabras clave → ruta local de imagen
// Las imágenes fueron descargadas desde rentamotorltda.com/nuestra-flota-de-vehiculos/
const IMAGENES_DIR = path.join(__dirname, 'imagenes');

const IMAGENES = {
  // Grupo A
  kwid:     path.join(IMAGENES_DIR, 'kwid.png'),
  picanto:  path.join(IMAGENES_DIR, 'picanto.png'),

  // Grupo B
  logan:    path.join(IMAGENES_DIR, 'logan.png'),
  sandero:  path.join(IMAGENES_DIR, 'sandero.png'),
  joy:      path.join(IMAGENES_DIR, 'joy.png'),

  // Grupo C
  versa:    path.join(IMAGENES_DIR, 'versa.png'),
  onix:     path.join(IMAGENES_DIR, 'onix.png'),
  mazda2:   path.join(IMAGENES_DIR, 'mazda2.png'), // si no existe, enviarFichaVehiculo cae a solo texto (BUG-06). El scraper debe descargarla; si no, se pide al cliente.

  // Grupo D
  tracker:  path.join(IMAGENES_DIR, 'tracker.png'),
  qashqai:  path.join(IMAGENES_DIR, 'qashqai.png'),
  duster:   path.join(IMAGENES_DIR, 'duster.png'),
  cx5:      path.join(IMAGENES_DIR, 'cx5.png'),

  // Grupo E
  captiva:  path.join(IMAGENES_DIR, 'captiva.webp'),
  montero:  path.join(IMAGENES_DIR, 'montero.png'),
  fortuner: path.join(IMAGENES_DIR, 'fortuner.png'),
  txl:      path.join(IMAGENES_DIR, 'prado.png'), // TXL = Prado en sitio
  runner4:  path.join(IMAGENES_DIR, 'runner4.png'),
};

// Palabras clave que mapean a cada vehículo
const KEYWORDS = [
  { keys: ['kwid'],                         imagen: IMAGENES.kwid,    nombre: 'Renault Kwid' },
  { keys: ['picanto'],                      imagen: IMAGENES.picanto, nombre: 'Kia Picanto' },
  { keys: ['logan'],                        imagen: IMAGENES.logan,   nombre: 'Renault Logan' },
  { keys: ['sandero'],                      imagen: IMAGENES.sandero, nombre: 'Renault Sandero' },
  { keys: ['joy'],                          imagen: IMAGENES.joy,     nombre: 'Chevrolet Joy' },
  { keys: ['versa'],                        imagen: IMAGENES.versa,   nombre: 'Nissan Versa' },
  { keys: ['onix'],                         imagen: IMAGENES.onix,    nombre: 'Chevrolet Onix' },
  { keys: ['mazda 2', 'mazda2'],            imagen: IMAGENES.mazda2,  nombre: 'Mazda 2' },
  { keys: ['tracker'],                      imagen: IMAGENES.tracker, nombre: 'Chevrolet Tracker' },
  { keys: ['qashqai', 'quashqai', 'qasqai'],imagen: IMAGENES.qashqai, nombre: 'Nissan Qashqai' },
  { keys: ['duster'],                       imagen: IMAGENES.duster,  nombre: 'Renault Duster' },
  { keys: ['cx5', 'cx-5', 'cx 5'],         imagen: IMAGENES.cx5,     nombre: 'Mazda CX5' },
  { keys: ['captiva'],                      imagen: IMAGENES.captiva, nombre: 'Chevrolet Captiva' },
  { keys: ['montero'],                      imagen: IMAGENES.montero, nombre: 'Mitsubishi Montero' },
  { keys: ['fortuner'],                     imagen: IMAGENES.fortuner,nombre: 'Toyota Fortuner' },
  { keys: ['txl', 'prado'],                 imagen: IMAGENES.txl,     nombre: 'Toyota TXL / Prado' },
  { keys: ['4runner', 'runner', 'four runner'], imagen: IMAGENES.runner4, nombre: 'Toyota 4Runner' },
];

/**
 * Busca si el texto menciona un vehículo específico.
 * @param {string} texto
 * @returns {{ imagen: string, nombre: string } | null}
 */
function buscarImagenVehiculo(texto) {
  const lower = texto.toLowerCase();
  for (const entry of KEYWORDS) {
    if (entry.keys.some(k => lower.includes(k))) {
      return { imagen: entry.imagen, nombre: entry.nombre };
    }
  }
  return null;
}

module.exports = { IMAGENES, KEYWORDS, buscarImagenVehiculo };
