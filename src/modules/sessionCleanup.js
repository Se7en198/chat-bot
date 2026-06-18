'use strict';

const logger = require('./logger');

// ============================================================
// LIMPIEZA DE SESIONES INACTIVAS
// Los Maps de conversación (historial Claude, historial de texto,
// estados) crecen sin límite en un proceso 24/7. Aquí se purgan
// las sesiones sin actividad reciente para evitar fuga de memoria.
// ============================================================

const TTL_MS = 2 * 60 * 60 * 1000;       // 2 horas de inactividad
const INTERVALO_MS = 15 * 60 * 1000;     // revisar cada 15 minutos

const ultimaActividad = new Map();        // idUsuario -> timestamp
const mapasRegistrados = [];              // Maps que se purgan por usuario inactivo

// Registra un Map para que sus entradas se eliminen cuando el usuario expire.
function registrarMapa(mapa) {
  mapasRegistrados.push(mapa);
}

// Marca actividad de un usuario (se llama en cada mensaje entrante).
function marcarActividad(idUsuario) {
  ultimaActividad.set(idUsuario, Date.now());
}

function limpiarInactivos() {
  const ahora = Date.now();
  let purgados = 0;
  for (const [id, ts] of ultimaActividad.entries()) {
    if (ahora - ts > TTL_MS) {
      for (const mapa of mapasRegistrados) mapa.delete(id);
      ultimaActividad.delete(id);
      purgados++;
    }
  }
  if (purgados > 0) logger.info(`[Cleanup] ${purgados} sesión(es) inactiva(s) purgada(s)`);
  return purgados;
}

const timer = setInterval(limpiarInactivos, INTERVALO_MS);
if (timer.unref) timer.unref(); // no impedir que el proceso termine

module.exports = { registrarMapa, marcarActividad, limpiarInactivos, TTL_MS };
