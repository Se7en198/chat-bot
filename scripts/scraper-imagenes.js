'use strict';

// ============================================================
// SCRAPER DE IMÁGENES DE FLOTA — Puppeteer headless (VPS-ready)
//
// Uso standalone:
//   node scripts/scraper-imagenes.js <url> <carpeta_destino>
//
// Uso programático:
//   const { scrapearImagenesFlota } = require('./scraper-imagenes');
//   await scrapearImagenesFlota('https://...', './clients/cliente1/imagenes');
// ============================================================

const puppeteer = require('puppeteer');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

/**
 * Descarga un archivo desde una URL a disco.
 * @param {string} url
 * @param {string} destino  ruta completa del archivo de salida
 */
function descargarArchivo(url, destino) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const archivo = fs.createWriteStream(destino);
    lib.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': new URL(url).origin } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        archivo.close();
        return descargarArchivo(res.headers.location, destino).then(resolve).catch(reject);
      }
      res.pipe(archivo);
      archivo.on('finish', () => archivo.close(resolve));
    }).on('error', (err) => {
      fs.unlink(destino, () => {});
      reject(err);
    });
  });
}

/**
 * Extrae todas las URLs de imágenes de una página usando Puppeteer.
 * Soporta lazy-load (nitro, data-src, data-lazy-src, srcset, etc.)
 * @param {string} url
 * @returns {Promise<string[]>}
 */
async function extraerUrlsImagenes(url) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    await page.setViewport({ width: 1280, height: 900 });

    console.log(`   🌐 Abriendo ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

    // Scroll para disparar lazy-load
    await page.evaluate(async () => {
      await new Promise(resolve => {
        let totalHeight = 0;
        const distance = 300;
        const timer = setInterval(() => {
          window.scrollBy(0, distance);
          totalHeight += distance;
          if (totalHeight >= document.body.scrollHeight) {
            clearInterval(timer);
            resolve();
          }
        }, 150);
      });
    });

    // Esperar un poco más para que carguen las imágenes lazy
    await new Promise(r => setTimeout(r, 2000));

    // Extraer todas las URLs de imágenes posibles del DOM y del HTML fuente
    const urls = await page.evaluate(() => {
      const found = new Set();

      // Atributos estándar y lazy-load
      const ATTRS = ['src', 'data-src', 'data-lazy-src', 'nitro-lazy-src',
                     'data-original', 'data-image', 'data-bg', 'data-srcset', 'srcset'];

      document.querySelectorAll('img, [data-bg]').forEach(el => {
        for (const attr of ATTRS) {
          const val = el.getAttribute(attr);
          if (val) {
            // srcset puede tener múltiples URLs
            val.split(',').forEach(part => {
              const u = part.trim().split(' ')[0];
              if (u && u.startsWith('http')) found.add(u);
            });
          }
        }
        // currentSrc (imagen realmente cargada)
        if (el.currentSrc && el.currentSrc.startsWith('http')) found.add(el.currentSrc);
      });

      // Buscar en el HTML completo con regex (captura URLs en JS inline, CSS, etc.)
      const html = document.documentElement.innerHTML;
      const matches = html.match(/https?:\/\/[^\s"']+\.(jpg|jpeg|png|webp)/gi) || [];
      matches.forEach(u => found.add(u));

      return [...found];
    });

    return urls;
  } finally {
    await browser.close();
  }
}

/**
 * Filtra URLs que probablemente son imágenes de vehículos/productos
 * (descarta logos, iconos, plugins, thumbnails con -NNNxNNN).
 * @param {string[]} urls
 * @returns {string[]}
 */
function filtrarImagenesVehiculos(urls) {
  const EXCLUIR = [
    /plugins\//i, /elementor/i, /nitro-min/i, /favicon/i,
    /logo/i, /icon/i, /avatar/i, /emoji/i, /sprite/i,
    /-\d+x\d+\.(jpg|jpeg|png|webp)$/i,  // thumbnails redimensionados
  ];

  return urls.filter(url => {
    if (EXCLUIR.some(rx => rx.test(url))) return false;
    return true;
  });
}

/**
 * Descarga las imágenes filtradas a la carpeta destino.
 * Nombra cada archivo según el segmento final de la URL.
 * @param {string[]} urls
 * @param {string} carpeta
 * @returns {Promise<{ ok: string[], error: string[] }>}
 */
async function descargarImagenes(urls, carpeta) {
  fs.mkdirSync(carpeta, { recursive: true });
  const ok = [];
  const error = [];

  for (const url of urls) {
    const nombreRaw = path.basename(url.split('?')[0]);
    const nombre = decodeURIComponent(nombreRaw).replace(/[^a-zA-Z0-9._-]/g, '_');
    const destino = path.join(carpeta, nombre);

    // No re-descargar si ya existe y tiene tamaño razonable
    if (fs.existsSync(destino) && fs.statSync(destino).size > 5000) {
      ok.push(destino);
      continue;
    }

    try {
      await descargarArchivo(url, destino);
      const size = fs.statSync(destino).size;
      if (size < 3000) {
        // Imagen demasiado pequeña = placeholder, descartar
        fs.unlinkSync(destino);
        console.log(`   ⚠️  Descartada (placeholder): ${nombre}`);
      } else {
        ok.push(destino);
        console.log(`   ✅ ${nombre} (${Math.round(size / 1024)}KB)`);
      }
    } catch (err) {
      error.push(url);
      console.log(`   ❌ Error: ${nombre} — ${err.message}`);
    }
  }

  return { ok, error };
}

/**
 * Normaliza un texto para comparar (quita espacios, guiones, mayúsculas).
 */
function normalizar(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Asocia las imágenes descargadas a cada vehículo del catálogo y las guarda
 * con el nombre canónico que espera src/data/imagenes.js (kwid.png, etc.).
 * Reporta los vehículos sin imagen para pedírselas al cliente.
 * @param {string} carpeta  Carpeta con las imágenes descargadas
 * @param {Array<{keys:string[], imagen:string, nombre:string}>} keywords  Lista de vehículos (default: la de imagenes.js)
 * @returns {{ asignados: Array, faltantes: string[] }}
 */
function asignarImagenesAVehiculos(carpeta, keywords) {
  const lista = keywords || require('../src/data/imagenes').KEYWORDS;
  const archivos = fs.existsSync(carpeta) ? fs.readdirSync(carpeta) : [];
  const archivosNorm = archivos.map(a => ({ original: a, norm: normalizar(a) }));

  const asignados = [];
  const faltantes = [];

  for (const entry of lista) {
    const destinoNombre = path.basename(entry.imagen); // ej. kwid.png
    const destinoPath = path.join(carpeta, destinoNombre);

    // Ya cubierto si el archivo canónico existe con tamaño razonable
    if (fs.existsSync(destinoPath) && fs.statSync(destinoPath).size > 3000) {
      asignados.push({ vehiculo: entry.nombre, archivo: destinoNombre });
      continue;
    }

    // Buscar un archivo descargado cuyo nombre contenga alguna keyword del vehículo
    const keysNorm = entry.keys.map(normalizar);
    const match = archivosNorm.find(a => keysNorm.some(k => k.length >= 3 && a.norm.includes(k)));
    if (match) {
      fs.copyFileSync(path.join(carpeta, match.original), destinoPath);
      asignados.push({ vehiculo: entry.nombre, archivo: destinoNombre, origen: match.original });
      console.log(`   🔗 ${entry.nombre} → ${destinoNombre} (de ${match.original})`);
    } else {
      faltantes.push(entry.nombre);
    }
  }

  return { asignados, faltantes };
}

/**
 * Proceso completo: abre URL, extrae imágenes, filtra, descarga y asocia a vehículos.
 * @param {string} url          URL de la página de flota del cliente
 * @param {string} carpetaDest  Carpeta local donde guardar las imágenes
 * @returns {Promise<{ archivos: string[], errores: string[], asignados: Array, faltantes: string[] }>}
 */
async function scrapearImagenesFlota(url, carpetaDest) {
  console.log(`\n📸 Iniciando scraping de imágenes desde ${url}`);

  const todasUrls = await extraerUrlsImagenes(url);
  console.log(`   📋 ${todasUrls.length} URLs encontradas en total`);

  const urlsFiltradas = filtrarImagenesVehiculos(todasUrls);
  // Deduplicar preferiendo URLs "max-" o sin sufijo de tamaño
  const unicas = [...new Set(urlsFiltradas)];
  console.log(`   🔍 ${unicas.length} imágenes de vehículos para descargar`);

  const { ok, error } = await descargarImagenes(unicas, carpetaDest);
  console.log(`\n   ✅ ${ok.length} imágenes guardadas en ${carpetaDest}`);
  if (error.length) console.log(`   ❌ ${error.length} fallidas`);

  // Asociar cada imagen a su vehículo y detectar faltantes
  console.log(`\n   🚗 Asociando imágenes a vehículos del catálogo...`);
  const { asignados, faltantes } = asignarImagenesAVehiculos(carpetaDest);
  console.log(`   ✅ ${asignados.length} vehículos con imagen`);
  if (faltantes.length) {
    console.log(`   ⚠️  ${faltantes.length} vehículos SIN imagen — pedírselas al cliente:`);
    faltantes.forEach(v => console.log(`        • ${v}`));
  }

  return { archivos: ok, errores: error, asignados, faltantes };
}

// ── Ejecución standalone ──────────────────────────────────────
if (require.main === module) {
  const [,, url, carpeta] = process.argv;
  if (!url || !carpeta) {
    console.error('Uso: node scripts/scraper-imagenes.js <url> <carpeta_destino>');
    process.exit(1);
  }
  scrapearImagenesFlota(url, carpeta)
    .then(({ archivos, faltantes }) => {
      console.log(`\nListo. ${archivos.length} imágenes en ${carpeta}`);
      if (faltantes && faltantes.length) {
        console.log(`Faltan ${faltantes.length} vehículos (pedir al cliente): ${faltantes.join(', ')}`);
      }
      process.exit(0);
    })
    .catch(err => {
      console.error('Error fatal:', err);
      process.exit(1);
    });
}

module.exports = { scrapearImagenesFlota, asignarImagenesAVehiculos };
