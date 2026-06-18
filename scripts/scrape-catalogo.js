'use strict';

// Scraper de flota para rentamotorltda.com
// Uso: node scripts/scrape-catalogo.js
// Genera: src/data/catalogo_scraped.json

const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const URL_FLOTA = 'https://www.rentamotorltda.com/nuestra-flota-de-vehiculos/';
const OUTPUT = path.join(__dirname, '../src/data/catalogo_scraped.json');

// Precio por grupo (la página no lo muestra directamente en las tarjetas)
const PRECIOS_GRUPO = {
  'RENAULT KWID':        { precio: 'Desde $90.000 COP/día',  grupo: 'Grupo A — Económico' },
  'KIA PIACANTO':        { precio: 'Desde $90.000 COP/día',  grupo: 'Grupo A — Económico' },
  'KIA PICANTO':         { precio: 'Desde $90.000 COP/día',  grupo: 'Grupo A — Económico' },
  'RENAULT LOGAN':       { precio: 'Desde $110.000 COP/día', grupo: 'Grupo B — Compacto' },
  'RENAULT SANDERO':     { precio: 'Desde $110.000 COP/día', grupo: 'Grupo B — Compacto' },
  'CHEVROLET JOY':       { precio: 'Desde $110.000 COP/día', grupo: 'Grupo B — Compacto' },
  'NISSAN VERSA':        { precio: 'Desde $130.000 COP/día', grupo: 'Grupo C — Automático' },
  'CHEVROLET ONIX':      { precio: 'Desde $130.000 COP/día', grupo: 'Grupo C — Automático' },
  'MAZDA 2':             { precio: 'Desde $130.000 COP/día', grupo: 'Grupo C — Automático' },
  'MAZDA 3':             { precio: 'Desde $130.000 COP/día', grupo: 'Grupo C — Automático' },
  'CHEVROLET TRACKER':   { precio: 'Desde $170.000 COP/día', grupo: 'Grupo D — SUV Compacta' },
  'NISSAN QASHQAI':      { precio: 'Desde $170.000 COP/día', grupo: 'Grupo D — SUV Compacta' },
  'RENAULT DUSTER':      { precio: 'Desde $170.000 COP/día', grupo: 'Grupo D — SUV Compacta' },
  'MAZDA CX5':           { precio: 'Desde $170.000 COP/día', grupo: 'Grupo D — SUV Compacta' },
  'CHEVROLET CAPTIVA':   { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
  'MITSUBISHI MONTERO':  { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
  'TOYOTA FORTUNER':     { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
  'TOYOTA TXL':          { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
  'TOYOTA RUNNER':       { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
  'TOYOTA 4RUNNER':      { precio: 'Desde $220.000 COP/día', grupo: 'Grupo E — SUV 7 pax' },
};

function encontrarPrecioGrupo(nombre) {
  const upper = nombre.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  for (const [key, val] of Object.entries(PRECIOS_GRUPO)) {
    if (upper.includes(key) || key.includes(upper)) return val;
  }
  return { precio: 'Consultar precio', grupo: 'Sin clasificar' };
}

async function scrape() {
  console.log('Descargando página de flota...');
  const { data: html } = await axios.get(URL_FLOTA, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    timeout: 15000,
  });

  const $ = cheerio.load(html);
  const vehiculos = [];

  // Mapa imagen por nombre de vehículo (nitro-lazy-src)
  const imgPorNombre = {};
  $('img[nitro-lazy-src]').each((_, img) => {
    const alt = $(img).attr('alt') || '';
    const src = $(img).attr('nitro-lazy-src') || '';
    if (!src || !alt.trim()) return;
    const key = alt.replace(/^max\s+/i, '').trim().toUpperCase();
    if (!imgPorNombre[key]) imgPorNombre[key] = [];
    imgPorNombre[key].push(src);
  });

  // Tarjetas de vehículo: cada 'a' con href popup tiene un contenedor con el texto
  $('a[href*="elementor-action"]').each((_, a) => {
    const el = $(a);
    // El contenedor de la tarjeta es el ancestro column
    const card = el.closest('[class*="elementor-column"]');
    if (!card.length) return;

    const texto = card.text().trim().replace(/\s+/g, ' ');

    // Extraer nombre (primera línea en mayúsculas antes de transmisión)
    const nombreMatch = texto.match(/^([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 :\.]+?)(?:\s+(?:Automátic|Mecánic|Manual|Tracción|Automatica))/i);
    if (!nombreMatch) return;
    const nombre = nombreMatch[1].replace(/:$/, '').trim();

    // Extraer transmisión
    const transMatch = texto.match(/(Automátic[ao]|Mecánic[ao]|Manual|Tracción 4x4 Automátic[ao]|Automática)/i);
    const transmision = transMatch ? transMatch[1] : 'Consultar';

    // Extraer pasajeros
    const pasMatch = texto.match(/(\d+)\s*pasajeros/i);
    const pasajeros = pasMatch ? parseInt(pasMatch[1]) : 5;

    // Extraer características (líneas después de pasajeros)
    const caracteristicas = [];
    const featMatch = texto.match(/pasajeros([\s\S]*?)(?:Detalles|$)/i);
    if (featMatch) {
      featMatch[1].split(/\n|\.(?=\s*[A-Z])/).forEach(f => {
        const clean = f.trim().replace(/\s+/g, ' ');
        if (clean.length > 2 && clean.length < 60) caracteristicas.push(clean);
      });
    }

    // Buscar imágenes por nombre del vehículo
    const nombreKey = nombre.toUpperCase();
    let imagenes = imgPorNombre[nombreKey] || [];
    // Intento fuzzy si no encontró exacto
    if (!imagenes.length) {
      for (const [k, imgs] of Object.entries(imgPorNombre)) {
        if (k.includes(nombreKey) || nombreKey.includes(k)) {
          imagenes = imgs;
          break;
        }
      }
    }

    const { precio, grupo } = encontrarPrecioGrupo(nombre);

    vehiculos.push({
      nombre,
      grupo,
      transmision,
      pasajeros,
      caracteristicas: caracteristicas.slice(0, 6),
      precio,
      disponibilidad: 'Consultar disponibilidad',
      imagenes: imagenes.slice(0, 3),
    });
  });

  const resultado = {
    scraped_at: new Date().toISOString(),
    url: URL_FLOTA,
    total: vehiculos.length,
    vehiculos,
  };

  fs.writeFileSync(OUTPUT, JSON.stringify(resultado, null, 2), 'utf-8');
  console.log(`✅ Guardado: ${OUTPUT}`);
  console.log(`   Total vehículos: ${vehiculos.length}`);
  vehiculos.forEach(v => {
    console.log(`   - ${v.nombre} (${v.grupo}) | imgs: ${v.imagenes.length}`);
  });
}

scrape().catch(err => {
  console.error('Error en scraping:', err.message);
  process.exit(1);
});
