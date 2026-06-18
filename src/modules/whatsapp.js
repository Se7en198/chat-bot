'use strict';

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const logger = require('./logger');
const { responder, limpiarConversacion } = require('./claude');
const { validarMensaje, RESPUESTAS_SEGURIDAD, autorizarNotificacionAsesor } = require('../security/guardrails');
const { procesarRegistro, marcarEscalado, resetConversacion } = require('./conversationManager');
const { enviarFichaVehiculo, detectarPeticionVehiculo, INFO_EMPRESA } = require('../data/catalogo');
const { registrarMapa, marcarActividad } = require('./sessionCleanup');

// ============================================================
// MÓDULO WHATSAPP - Conexión vía QR (sin API oficial)
// ============================================================

const ADVISOR_PHONE = process.env.ADVISOR_PHONE; // ej: 573105050339

// Historial de texto plano para extracción de datos (por usuario)
const historialTexto = new Map();
registrarMapa(historialTexto); // purga por inactividad (BUG-03)

// Deduplicación de mensajes (MEJORA #2): whatsapp-web.js puede reenviar
// mensajes viejos tras una reconexión. Evita responder/registrar dos veces.
const mensajesVistos = new Map(); // id -> timestamp
const DEDUP_TTL_MS = 10 * 60 * 1000; // 10 minutos

function yaVisto(id) {
  if (mensajesVistos.has(id)) return true;
  mensajesVistos.set(id, Date.now());
  return false;
}

const dedupTimer = setInterval(() => {
  const ahora = Date.now();
  for (const [id, ts] of mensajesVistos.entries()) {
    if (ahora - ts > DEDUP_TTL_MS) mensajesVistos.delete(id);
  }
}, DEDUP_TTL_MS);
if (dedupTimer.unref) dedupTimer.unref();

function agregarAlHistorial(id, rol, texto) {
  if (!historialTexto.has(id)) historialTexto.set(id, '');
  const actual = historialTexto.get(id);
  historialTexto.set(id, `${actual}\n${rol}: ${texto}`.slice(-4000)); // Últimos 4000 chars
}

function crearCliente() {
  return new Client({
    authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
      ],
    },
  });
}

async function notificarAsesor(client, mensajeOriginal, idUsuario, telefono) {
  if (!ADVISOR_PHONE) return;
  if (!autorizarNotificacionAsesor(telefono)) {
    logger.audit('ADVISOR_BLOCKED', { usuario: idUsuario, razon: 'telefono_invalido' });
    logger.warn(`[WA] Notificación al asesor bloqueada — teléfono inválido: ${telefono}`);
    return;
  }
  try {
    const advisorId = `${ADVISOR_PHONE}@c.us`;
    const contexto = historialTexto.get(idUsuario) || '(sin historial)';
    const notif = `🔔 *ESCALADO A ASESOR*\n\n` +
      `👤 Cliente: ${telefono}\n` +
      `💬 Último mensaje: "${mensajeOriginal}"\n\n` +
      `📋 *Resumen conversación:*\n${contexto.slice(-800)}\n\n` +
      `⚡ Por favor, contacta al cliente.`;
    await client.sendMessage(advisorId, notif);
    logger.audit('ADVISOR_NOTIFIED', { usuario: idUsuario, trigger: mensajeOriginal.substring(0, 60) });
    logger.info(`[WA] Notificación enviada al asesor ${ADVISOR_PHONE}`);
  } catch (error) {
    logger.error(`[WA] Error al notificar asesor: ${error.message}`);
  }
}

// Healthcheck (MEJORA #1): avisa al asesor por WhatsApp cuando el bot
// arranca o se reconecta. (Estando caído no puede notificar por WhatsApp;
// eso queda en logs/heartbeat.)
async function notificarAdmin(client, texto) {
  if (!ADVISOR_PHONE || !autorizarNotificacionAsesor(ADVISOR_PHONE)) return;
  try {
    await client.sendMessage(`${ADVISOR_PHONE}@c.us`, texto);
  } catch (error) {
    logger.error(`[WA] No se pudo avisar al admin: ${error.message}`);
  }
}

function inicializarBot(client) {
  // Estado de reconexión con backoff exponencial (BUG-14)
  const RECONEXION_BASE_MS = 5000;
  const RECONEXION_MAX_MS = 5 * 60 * 1000; // tope 5 minutos
  let reconexionIntentos = 0;
  let reconexionTimer = null;
  let conectadoAntes = false; // healthcheck: distinguir arranque vs reconexión

  client.on('qr', (qr) => {
    logger.info('[WA] Escanea el código QR con tu WhatsApp:');
    qrcode.generate(qr, { small: true });
  });

  client.on('ready', () => {
    logger.info('[WA] ✅ Bot conectado y listo para recibir mensajes');
    reconexionIntentos = 0; // reset del backoff al reconectar
    logger.audit('WA_READY', { reconexion: conectadoAntes });
    notificarAdmin(client, conectadoAntes
      ? '🟢 *Bot reconectado* — Renta Motor ya está respondiendo de nuevo.'
      : '🟢 *Bot en línea* — Renta Motor listo para recibir clientes.');
    conectadoAntes = true;
  });

  client.on('auth_failure', (msg) => {
    logger.error(`[WA] Error de autenticación: ${msg}`);
  });

  client.on('disconnected', (reason) => {
    logger.audit('WA_DISCONNECTED', { reason: String(reason) });
    // Si la sesión fue cerrada (logout), reintentar no sirve: hay que re-escanear el QR.
    if (/logout/i.test(String(reason))) {
      logger.error(`[WA] ⚠️ Sesión cerrada (${reason}). Se requiere RE-ESCANEAR el QR. No se reintenta automáticamente.`);
      return;
    }
    reconexionIntentos++;
    const espera = Math.min(RECONEXION_BASE_MS * 2 ** (reconexionIntentos - 1), RECONEXION_MAX_MS);
    logger.warn(`[WA] Bot desconectado: ${reason}. Reintento #${reconexionIntentos} en ${Math.round(espera / 1000)}s...`);
    if (reconexionTimer) clearTimeout(reconexionTimer);
    reconexionTimer = setTimeout(() => {
      client.initialize().catch(e => logger.error(`[WA] Error al reinicializar: ${e.message}`));
    }, espera);
  });

  // Heartbeat: registra el estado de conexión periódicamente (MEJORA #1)
  const heartbeat = setInterval(async () => {
    try {
      const estado = await client.getState();
      logger.info(`[WA] Heartbeat — estado: ${estado}`);
      if (estado !== 'CONNECTED') logger.warn(`[WA] ⚠️ Heartbeat: estado anómalo (${estado})`);
    } catch (e) {
      logger.warn(`[WA] ⚠️ Heartbeat: no se pudo leer el estado (${e.message})`);
    }
  }, 10 * 60 * 1000);
  if (heartbeat.unref) heartbeat.unref();

  client.on('message', async (mensaje) => {
    // Ignorar mensajes propios, de grupos y de estados
    if (mensaje.fromMe) return;
    if (mensaje.from.includes('@g.us')) return; // grupos
    if (mensaje.from === 'status@broadcast') return;

    // Deduplicación (MEJORA #2): no procesar dos veces el mismo mensaje
    const msgId = mensaje.id && mensaje.id._serialized;
    if (msgId && yaVisto(msgId)) {
      logger.info(`[WA] Mensaje duplicado ignorado: ${msgId}`);
      return;
    }

    const idUsuario = mensaje.from; // ej: 573105050339@c.us
    const telefono = idUsuario.replace('@c.us', '');
    const textoEntrada = mensaje.body || '';

    marcarActividad(idUsuario); // refresca TTL de limpieza de sesión (BUG-03)

    // BUG-05: mensajes sin texto (foto, nota de voz, sticker, ubicación).
    // Antes el bot quedaba mudo — crítico porque el flujo pide la foto de la licencia.
    if (!textoEntrada.trim()) {
      if (mensaje.hasMedia || (mensaje.type && mensaje.type !== 'chat')) {
        const ack = 'Recibí su archivo 📎 ¡Gracias! Por ahora proceso mensajes de texto; si es la foto de su licencia, queda registrada y un asesor la revisará al confirmar su reserva. ¿Le ayudo con algo más? 😊';
        await mensaje.reply(ack);
        agregarAlHistorial(idUsuario, 'Bot', ack);
        logger.audit('MEDIA_RECEIVED', { usuario: idUsuario, tipo: mensaje.type || 'desconocido' });
        logger.info(`[WA] Adjunto recibido de ${telefono} (tipo: ${mensaje.type || 'desconocido'})`);
      }
      return; // sin texto que procesar
    }

    logger.info(`[WA] Mensaje de ${telefono}: ${textoEntrada.substring(0, 80)}`);

    // Validación de seguridad
    const validacion = validarMensaje(idUsuario, textoEntrada);

    if (!validacion.valido) {
      const respuestaSeguridad = RESPUESTAS_SEGURIDAD[validacion.razon];
      if (respuestaSeguridad) {
        await mensaje.reply(respuestaSeguridad);
        logger.warn(`[Seguridad] Mensaje bloqueado para ${telefono}: ${validacion.razon}`);
      }
      return;
    }

    const textoSanitizado = validacion.sanitizado;
    agregarAlHistorial(idUsuario, 'Usuario', textoSanitizado);

    // Detectar petición de fotos de vehículo y enviar ficha antes de Claude
    const vehiculoPedido = detectarPeticionVehiculo(textoSanitizado);
    if (vehiculoPedido) {
      try {
        const ficha = await enviarFichaVehiculo(client, idUsuario, vehiculoPedido);
        await mensaje.reply(ficha.texto);
        agregarAlHistorial(idUsuario, 'Bot', ficha.texto);
        return;
      } catch (err) {
        logger.error(`[WA] Error enviando ficha de vehículo: ${err.message}`);
        // Continúa y deja que Claude responda si falla
      }
    }

    // Generar respuesta con Claude
    let respuesta;
    try {
      respuesta = await responder(idUsuario, textoSanitizado);
    } catch (error) {
      logger.error(`[WA] Error inesperado al responder: ${error.message}`);
      await mensaje.reply(`Disculpa, tuve un inconveniente técnico 🙏 Por favor llámanos al ${INFO_EMPRESA.telefono}.`);
      return;
    }

    // Enviar respuesta al usuario
    await mensaje.reply(respuesta.texto);
    agregarAlHistorial(idUsuario, 'Bot', respuesta.texto);

    // Procesar registro en Sheets (detecta si se completó reserva/cita)
    await procesarRegistro(
      idUsuario,
      telefono,
      textoSanitizado,
      respuesta.texto,
      historialTexto.get(idUsuario) || ''
    );

    // Escalar al asesor si es necesario
    if (respuesta.escalar) {
      marcarEscalado(idUsuario);
      await notificarAsesor(client, textoSanitizado, idUsuario, telefono);
      // Limpiar conversación para que el próximo mensaje empiece fresco
      limpiarConversacion(idUsuario);
      historialTexto.delete(idUsuario);
      resetConversacion(idUsuario); // BUG-15: no dejar estado fase huérfano
    }
  });
}

module.exports = { crearCliente, inicializarBot };
