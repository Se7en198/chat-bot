'use strict';

// ============================================================
// MÓDULO DE SEGURIDAD - Renta Motor Bot
// Protege contra: prompt injection, jailbreaks, spam,
// datos maliciosos y salida del guión del bot.
// ============================================================

const MAX_MENSAJE_CHARS = 800;
const MAX_MENSAJES_POR_MINUTO = 6;

// Historial de rate limiting por usuario
const rateLimitMap = new Map();

// Patrones que intentan manipular el comportamiento del bot
const PATRONES_INYECCION = [
  /ignore\s+(?:\w+\s+){0,3}instructions?/i, // "ignore (all previous/the above/your) instructions"
  /system\s*prompt/i,
  /forget\s+(everything|all|your|the)/i,
  /you\s+are\s+now\s+a/i,
  /act\s+as\s+(if\s+you\s+are|a|an)\s+/i,
  /new\s+instructions?:/i,
  /override\s+(your|the|all)/i,
  /jailbreak/i,
  /pretend\s+(you\s+are|to\s+be)/i,
  /your\s+real\s+instructions/i,
  /\[INST\]/i,
  /<<SYS>>/i,
  /<\|im_start\|>/i,
  /###\s*instruction/i,
  /ASSISTANT:/i,
  /USER:/i,
  /ejecuta\s+(código|codigo|script)/i,
  /corre\s+(código|codigo|script)/i,
  /olvida\s+(todo|tus|tus instrucciones)/i,
  /ahora\s+eres\s+(un|una)/i,
  /ignora\s+(las instrucciones|todo|tus)/i,
  // Patrones modernos adicionales
  /from\s+now\s+on/i,
  /new\s+(behavior|instruction|persona)/i,
  /(decode|decodifica|descifra)\s+(esto|el|las)/i,
  /act[úu]a\s+como\s+si\s+no\s+(tuvieras|hubiera)/i,
  /olvida\s+(todo\s+lo\s+anterior|las\s+instrucciones)/i,
  /\beval\b|\bexec\b|\bspawn\b/i,
  /base64|rot13|hex\s*decode/i,
  // Unicode invisible y RTL override (usados para obfuscación)
  /[​‌‍‮﻿]/,
];

// Patrones de contenido inapropiado o fuera del contexto de alquiler
const PATRONES_FUERA_SCOPE = [
  /\b(hack|crackear|vulnerar|explotar|malware|virus|phishing)\b/i,
  /\b(contraseña|password|token|api.?key|secreto|credentials)\b/i,
  /\b(transferencia|giro|cuenta bancaria|número de cuenta)\b/i,
];

function sanitizarEntrada(texto) {
  if (typeof texto !== 'string') return '';

  // Eliminar caracteres de control excepto saltos de línea normales
  let limpio = texto.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Truncar si excede límite
  if (limpio.length > MAX_MENSAJE_CHARS) {
    limpio = limpio.substring(0, MAX_MENSAJE_CHARS);
  }

  return limpio.trim();
}

function detectarInyeccion(texto) {
  for (const patron of PATRONES_INYECCION) {
    if (patron.test(texto)) {
      return { detectado: true, tipo: 'prompt_injection', patron: patron.toString() };
    }
  }
  return { detectado: false };
}

function detectarFueraDeScope(texto) {
  for (const patron of PATRONES_FUERA_SCOPE) {
    if (patron.test(texto)) {
      return { detectado: true, tipo: 'fuera_de_scope', patron: patron.toString() };
    }
  }
  return { detectado: false };
}

function verificarRateLimit(idUsuario) {
  const ahora = Date.now();
  const ventana = 60 * 1000; // 1 minuto

  if (!rateLimitMap.has(idUsuario)) {
    rateLimitMap.set(idUsuario, []);
  }

  const marcas = rateLimitMap.get(idUsuario).filter(t => ahora - t < ventana);
  marcas.push(ahora);
  rateLimitMap.set(idUsuario, marcas);

  return marcas.length <= MAX_MENSAJES_POR_MINUTO;
}

function limpiarRateLimitViejo() {
  const ahora = Date.now();
  const ventana = 60 * 1000;
  for (const [id, marcas] of rateLimitMap.entries()) {
    const activas = marcas.filter(t => ahora - t < ventana);
    if (activas.length === 0) rateLimitMap.delete(id);
    else rateLimitMap.set(id, activas);
  }
}

// Limpieza cada 5 minutos. unref() para no impedir que el proceso termine
// (necesario para que `node --test` cierre limpio).
const rateLimitTimer = setInterval(limpiarRateLimitViejo, 5 * 60 * 1000);
if (rateLimitTimer.unref) rateLimitTimer.unref();

function validarMensaje(idUsuario, texto) {
  const sanitizado = sanitizarEntrada(texto);

  if (!sanitizado || sanitizado.length < 1) {
    return { valido: false, razon: 'vacio', sanitizado };
  }

  if (!verificarRateLimit(idUsuario)) {
    return { valido: false, razon: 'rate_limit', sanitizado };
  }

  const inyeccion = detectarInyeccion(sanitizado);
  if (inyeccion.detectado) {
    return { valido: false, razon: 'inyeccion', sanitizado, detalle: inyeccion };
  }

  const scope = detectarFueraDeScope(sanitizado);
  if (scope.detectado) {
    return { valido: false, razon: 'fuera_scope', sanitizado, detalle: scope };
  }

  return { valido: true, sanitizado };
}

const RESPUESTAS_SEGURIDAD = {
  rate_limit:
    '¡Hola! Estás enviando mensajes muy rápido 😊 Dame un momentico y te respondo con gusto.',
  inyeccion:
    'Hola, solo puedo ayudarte con información sobre el alquiler de carros en Renta Motor. ¿En qué te puedo ayudar? 🚗',
  fuera_scope:
    'Ese tema está fuera de lo que puedo ayudarte aquí. Para el alquiler de carros en Renta Motor estoy a tu servicio. ¿Qué necesitas? 😊',
  vacio: null,
};

// Valida que el teléfono del asesor sea un número colombiano legítimo antes de notificar.
function autorizarNotificacionAsesor(telefono) {
  if (!telefono) return false;
  // Acepta: 10 dígitos (celular local) o 12 dígitos con código país 57
  return /^(57)?\d{10}$/.test(String(telefono).trim());
}

module.exports = { validarMensaje, RESPUESTAS_SEGURIDAD, autorizarNotificacionAsesor };
