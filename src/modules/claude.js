'use strict';

const path = require('path');
const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk');
const { construirSystemPrompt } = require('../security/systemPrompt');
const { INFO_EMPRESA } = require('../data/catalogo');
const logger = require('./logger');

const { registrarMapa } = require('./sessionCleanup');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const conversaciones = new Map();
registrarMapa(conversaciones); // purga por inactividad (BUG-03)
const MAX_HISTORIAL = 20;

function cargarSystemPrompt() {
  const clientId = process.env.CLIENT_ID;
  if (clientId) {
    const promptPath = path.join(process.cwd(), 'clients', clientId, 'prompt.txt');
    if (fs.existsSync(promptPath)) {
      logger.info(`[Claude] Cargando prompt desde clients/${clientId}/prompt.txt`);
      return fs.readFileSync(promptPath, 'utf8');
    }
  }
  return construirSystemPrompt();
}

// Instrucción del marcador de escalado. Se anexa SIEMPRE, sin importar si el
// prompt viene de construirSystemPrompt() o de clients/<id>/prompt.txt, para que
// el escalado funcione igual en todos los clientes (BUG-02).
const INSTRUCCION_ESCALADO = `

== SEÑAL TÉCNICA DE ESCALADO (OBLIGATORIO) ==
Cuando decidas escalar a un asesor humano —porque el cliente lo pide, hay una queja seria, un accidente o emergencia, un tema legal/contractual, o algo fuera de tu alcance— termina tu mensaje con el marcador literal [ESCALAR] en una línea aparte.
Este marcador es técnico: se elimina automáticamente antes de enviar el mensaje al cliente. NUNCA lo expliques, NUNCA lo menciones y NUNCA lo uses si no vas a escalar de verdad.`;

const SYSTEM_PROMPT = cargarSystemPrompt() + INSTRUCCION_ESCALADO;

// Palabras que indican que el usuario quiere escalar a humano
const TRIGGERS_ESCALADO = [
  'hablar con una persona', 'hablar con alguien', 'asesor humano',
  'agente humano', 'quiero un asesor', 'comunícame', 'comunicame',
  'queja', 'reclamo', 'problema grave', 'accidente', 'emergencia',
  'hablar con ustedes', 'llamarlos', 'no me está ayudando',
  'no me ayuda', 'inútil', 'mal servicio',
];

function detectarEscalado(texto) {
  const lower = texto.toLowerCase();
  return TRIGGERS_ESCALADO.some(t => lower.includes(t));
}

const MENSAJE_ESCALADO_DEFAULT =
  'Entendido, voy a conectarte con uno de nuestros asesores para que te ayude mejor. En un momento te contactan. ¡Gracias por tu paciencia! 😊';

// Detecta y quita el marcador técnico [ESCALAR] de la respuesta de Claude (BUG-02).
function procesarMarcadorEscalado(texto) {
  const escalar = /\[\s*ESCALAR\s*\]/i.test(texto);
  let limpio = texto.replace(/\[\s*ESCALAR\s*\]/gi, '').trim();
  if (escalar && !limpio) limpio = MENSAJE_ESCALADO_DEFAULT;
  return { texto: limpio, escalar };
}

function obtenerHistorial(idUsuario) {
  if (!conversaciones.has(idUsuario)) {
    conversaciones.set(idUsuario, []);
  }
  return conversaciones.get(idUsuario);
}

function agregarMensaje(idUsuario, role, content) {
  const historial = obtenerHistorial(idUsuario);
  historial.push({ role, content });

  // Mantener solo los últimos MAX_HISTORIAL mensajes para ahorrar tokens
  if (historial.length > MAX_HISTORIAL) {
    // Siempre conservamos los primeros 2 (contexto inicial) y los últimos MAX_HISTORIAL-2
    const recientes = historial.splice(-(MAX_HISTORIAL - 2));
    historial.length = 0;
    historial.push(...recientes);
    conversaciones.set(idUsuario, historial);
  }
}

function limpiarConversacion(idUsuario) {
  conversaciones.delete(idUsuario);
}

async function responder(idUsuario, mensajeUsuario) {
  // Verificar si el usuario quiere escalar antes de llamar a la API
  if (detectarEscalado(mensajeUsuario)) {
    return {
      texto: 'Entendido, voy a conectarte con uno de nuestros asesores para que te ayude mejor. En un momento te contactan. ¡Gracias por tu paciencia! 😊',
      escalar: true,
    };
  }

  agregarMensaje(idUsuario, 'user', mensajeUsuario);

  try {
    const respuesta = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 600, // Respuestas concisas para WhatsApp
      system: SYSTEM_PROMPT,
      messages: obtenerHistorial(idUsuario),
    });

    const textoCrudo = respuesta.content[0]?.text ?? '';

    if (!textoCrudo) {
      throw new Error('Respuesta vacía de Claude');
    }

    // Detección robusta de escalado vía marcador técnico (BUG-02).
    const { texto: textoRespuesta, escalar } = procesarMarcadorEscalado(textoCrudo);

    agregarMensaje(idUsuario, 'assistant', textoRespuesta);

    logger.info(`[Claude] Usuario ${idUsuario} — tokens usados: input=${respuesta.usage.input_tokens} output=${respuesta.usage.output_tokens}`);

    return { texto: textoRespuesta, escalar };
  } catch (error) {
    // Rollback: quitar el mensaje 'user' que agregamos antes de llamar a la API.
    // Si no, en el próximo mensaje quedarían dos roles 'user' seguidos y la API
    // de Anthropic rechazaría TODOS los mensajes siguientes (error 400) — la
    // conversación quedaría bloqueada para siempre.
    const historial = obtenerHistorial(idUsuario);
    if (historial.length > 0 && historial[historial.length - 1].role === 'user') {
      historial.pop();
    }

    logger.error(`[Claude] Error al generar respuesta para ${idUsuario}: ${error.message}`);

    // Respuesta de fallback segura — nunca deja al usuario sin respuesta
    return {
      texto: `Disculpa, tuve un inconveniente técnico en este momento 🙏 Por favor escríbenos al ${INFO_EMPRESA.whatsapp} o llámanos al ${INFO_EMPRESA.telefono} y con gusto te atendemos.`,
      escalar: false,
    };
  }
}

module.exports = { responder, limpiarConversacion, procesarMarcadorEscalado, detectarEscalado };
