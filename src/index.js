'use strict';

// ============================================================
// BOT WHATSAPP — MULTI-CLIENTE
// Punto de entrada principal
// Uso: CLIENT_ID=rentamotor npm start
// ============================================================

const path = require('path');
const fs = require('fs');

// Si hay CLIENT_ID, carga primero el .env del cliente (tiene prioridad)
const clientId = process.env.CLIENT_ID;
if (clientId) {
  const clientEnv = path.join(process.cwd(), 'clients', clientId, '.env');
  if (fs.existsSync(clientEnv)) {
    require('dotenv').config({ path: clientEnv, override: true });
  }
}
// Luego carga el .env raíz (sin override — las vars del cliente ya están fijadas)
require('dotenv').config();

const logger = require('./modules/logger');
const { crearCliente, inicializarBot } = require('./modules/whatsapp');
const { inicializarSheets } = require('./modules/sheets');
const { autorizarNotificacionAsesor } = require('./security/guardrails');

// Validar variables de entorno requeridas
function validarConfig() {
  const requeridas = ['ANTHROPIC_API_KEY', 'ADVISOR_PHONE'];
  const faltantes = requeridas.filter(k => !process.env[k]);
  if (faltantes.length > 0) {
    logger.error(`[Config] Variables faltantes en .env: ${faltantes.join(', ')}`);
    process.exit(1);
  }

  // ADVISOR_PHONE debe ser solo dígitos con código país (ej: 573105050339).
  // Si trae '+' o espacios, ${ADVISOR_PHONE}@c.us genera un ID inválido y las
  // notificaciones al asesor fallan en silencio (BUG-16).
  if (!autorizarNotificacionAsesor(process.env.ADVISOR_PHONE)) {
    logger.error(`[Config] ADVISOR_PHONE inválido: "${process.env.ADVISOR_PHONE}". Debe ser solo dígitos con código país, ej: 573105050339 (sin +, sin espacios).`);
    process.exit(1);
  }

  if (!process.env.GOOGLE_SHEET_ID) {
    logger.warn('[Config] GOOGLE_SHEET_ID no configurado — el registro en Sheets estará desactivado');
  }
}

let clienteWA = null;

async function main() {
  logger.info('=================================================');
  const clientLabel = process.env.CLIENT_ID || 'default';
  logger.info(`  🚗 Bot WhatsApp iniciando — cliente: ${clientLabel}`);
  logger.info('=================================================');

  validarConfig();

  // Inicializar Google Sheets (no bloquea si falla)
  await inicializarSheets();

  // Inicializar WhatsApp
  clienteWA = crearCliente();
  inicializarBot(clienteWA);

  logger.info('[Main] Iniciando cliente WhatsApp — espera el QR...');
  await clienteWA.initialize();
}

// Apagado limpio: cierra Chromium para no dejar procesos zombie en el VPS (BUG-12)
async function apagar(senal) {
  logger.info(`[Main] Señal ${senal} recibida — cerrando bot...`);
  try {
    if (clienteWA) await clienteWA.destroy();
  } catch (error) {
    logger.error(`[Main] Error al cerrar WhatsApp: ${error.message}`);
  }
  process.exit(0);
}

// Manejo global de errores no capturados.
// Tras un uncaughtException el estado de Node es indefinido: salir y dejar que
// PM2 reinicie limpio en vez de seguir en un estado potencialmente corrupto (BUG-13).
process.on('uncaughtException', (error) => {
  logger.error(`[Main] Error no capturado: ${error.message}`);
  logger.error(error.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error(`[Main] Promesa rechazada sin manejo: ${reason}`);
});

process.on('SIGINT', () => apagar('SIGINT'));   // Ctrl+C
process.on('SIGTERM', () => apagar('SIGTERM')); // pm2 stop/restart, kill

main();
