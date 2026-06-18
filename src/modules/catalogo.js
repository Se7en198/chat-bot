'use strict';

// Módulo de catálogo con imágenes
// En pruebas: lee de catalogo_scraped.json (scrapeado de la web)
// En producción: se reemplazará por catálogo de WhatsApp Business

const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { MessageMedia } = require('whatsapp-web.js');
const logger = require('./logger');

const SCRAPED_PATH = path.join(__dirname, '../data/catalogo_scraped.json');
const IMAGENES_DIR = path.join(__dirname, '../data/imagenes');

let _catalogo = null;

function cargarCatalogo() {
  if (_catalogo) return _catalogo;
  try {
    _catalogo = require(SCRAPED_PATH);
    logger.info(`[Catalogo] Cargados ${_catalogo.total} vehículos del catálogo scrapeado`);
  } catch {
    logger.warn('[Catalogo] No se encontró catalogo_scraped.json. Ejecuta: node scripts/scrape-catalogo.js');
    _catalogo = { vehiculos: [] };
  }
  return _catalogo;
}

// Busca un vehículo por nombre (fuzzy)
function buscarVehiculo(query) {
  const cat = cargarCatalogo();
  const q = query.toLowerCase().trim();
  return cat.vehiculos.find(v =>
    v.nombre.toLowerCase().includes(q) ||
    q.includes(v.nombre.toLowerCase().split(' ')[1] || '') ||
    v.nombre.toLowerCase().split(' ').some(p => p.length > 3 && q.includes(p))
  ) || null;
}

// Obtiene ruta local de imagen del vehículo
function rutaImagenLocal(nombre) {
  const archivo = nombre.replace(/\s+/g, '_').toLowerCase() + '.png';
  const ruta = path.join(IMAGENES_DIR, archivo);
  return fs.existsSync(ruta) ? ruta : null;
}

// Carga imagen desde disco o descarga de URL como MessageMedia
async function obtenerImagen(nombreVehiculo, url) {
  const local = rutaImagenLocal(nombreVehiculo);
  if (local) {
    const base64 = fs.readFileSync(local).toString('base64');
    return new MessageMedia('image/png', base64);
  }
  const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 10000 });
  const contentType = resp.headers['content-type'] || 'image/jpeg';
  const base64 = Buffer.from(resp.data).toString('base64');
  return new MessageMedia(contentType, base64);
}

// Arma y envía fotos + info de un vehículo al chat de WhatsApp
async function enviarFichaVehiculo(client, chatId, nombreVehiculo) {
  const v = buscarVehiculo(nombreVehiculo);

  if (!v) {
    return {
      encontrado: false,
      texto: `No encontré información de ese vehículo. ¿Puede confirmar el nombre? Tenemos: Logan, Sandero, Joy, Versa, Onix, Mazda 2, Tracker, Qashqai, Duster, CX5, Captiva, Montero, Fortuner, TXL, 4Runner.`,
    };
  }

  const caract = v.caracteristicas?.length
    ? v.caracteristicas.map(c => `  ✅ ${c}`).join('\n')
    : '';

  const ficha = `🚗 *${v.nombre}*\n` +
    `📂 ${v.grupo}\n` +
    `⚙️ Transmisión: ${v.transmision}\n` +
    `👥 Pasajeros: ${v.pasajeros}\n` +
    (caract ? `\n*Equipamiento:*\n${caract}\n` : '') +
    `\n💰 *${v.precio}*\n` +
    `📅 ${v.disponibilidad}\n\n` +
    `_Los precios varían según fechas. El asesor confirma disponibilidad._`;

  // Enviar fotos: primero busca en disco local, luego descarga de URL
  const localRuta = rutaImagenLocal(v.nombre);
  if (localRuta || v.imagenes?.length) {
    try {
      const media = await obtenerImagen(v.nombre, v.imagenes?.[0]);
      await client.sendMessage(chatId, media, { caption: v.nombre });
    } catch (err) {
      logger.warn(`[Catalogo] No se pudo enviar imagen de ${v.nombre}: ${err.message}`);
    }
  }

  return { encontrado: true, texto: ficha };
}

// Detecta si el mensaje del usuario está pidiendo ver/mostrar un vehículo
function detectarPeticionVehiculo(texto) {
  const t = texto.toLowerCase();
  const verbos = /muéstr|mostrar|ver|foto|imagen|cómo es|cómo luce|quiero ver|tiene foto|envíame/i;
  const vehiculos = /tracker|qashqai|duster|cx5|captiva|montero|fortuner|txl|4runner|runner|versa|onix|mazda|logan|sandero|joy|kwid|picanto/i;

  if (!verbos.test(t) && !vehiculos.test(t)) return null;

  const match = t.match(/tracker|qashqai|duster|cx5|captiva|montero|fortuner|txl|4runner|runner|versa|onix|mazda 2|mazda 3|mazda cx5|logan|sandero|joy|kwid|picanto/i);
  return match ? match[0] : null;
}

module.exports = { buscarVehiculo, enviarFichaVehiculo, detectarPeticionVehiculo, cargarCatalogo };
