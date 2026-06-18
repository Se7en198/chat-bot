'use strict';

const { registrarReserva, registrarCita } = require('./sheets');
const { registrarMapa } = require('./sessionCleanup');
const logger = require('./logger');

// Estado posible: 'conversando' | 'recopilando_reserva' | 'recopilando_cita' | 'escalado'
const estados = new Map();
registrarMapa(estados); // purga por inactividad (BUG-03)

const KEYWORDS_RESERVA = [
  'reservar', 'reserva', 'apartar', 'quiero el carro', 'quiero rentar',
  'quiero alquilar', 'quiero arrendar', 'separar el carro', 'tomar el carro',
  'reservarlo', 'lo reservo',
];

const KEYWORDS_CITA = [
  'cita', 'ir a la oficina', 'visitar', 'ver el carro', 'conocer el carro',
  'agendar visita', 'quiero ir', 'puedo ir', 'pueden atenderme', 'visita',
];

// Datos que el bot va extrayendo turno a turno
function obtenerEstado(idUsuario) {
  return estados.get(idUsuario) || { fase: 'conversando', datos: {} };
}

function guardarEstado(idUsuario, estado) {
  estados.set(idUsuario, estado);
}

function detectarIntento(texto) {
  const lower = texto.toLowerCase();
  if (KEYWORDS_RESERVA.some(k => lower.includes(k))) return 'reserva';
  if (KEYWORDS_CITA.some(k => lower.includes(k))) return 'cita';
  return null;
}

const MESES = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6,
  agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
};

// Convierte un texto de fecha a Date, o null si no se reconoce (BUG-10).
function parsearFecha(texto) {
  if (!texto) return null;
  const t = texto.toLowerCase().trim();
  const ahora = new Date();

  // dd/mm/yyyy, dd-mm-yyyy, o dd/mm (sin año)
  let m = /(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/.exec(t);
  if (m) {
    const dia = parseInt(m[1], 10);
    const mes = parseInt(m[2], 10) - 1;
    let anio = m[3] ? parseInt(m[3], 10) : ahora.getFullYear();
    if (anio < 100) anio += 2000;
    const d = new Date(anio, mes, dia);
    if (!isNaN(d.getTime()) && d.getDate() === dia && d.getMonth() === mes) return d;
  }

  // "DD de MES [de YYYY]"
  m = /(\d{1,2})\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?/.exec(t);
  if (m && MESES[m[2]] !== undefined) {
    const dia = parseInt(m[1], 10);
    const mes = MESES[m[2]];
    const anio = m[3] ? parseInt(m[3], 10) : ahora.getFullYear();
    let d = new Date(anio, mes, dia);
    // Si no se dio año y la fecha ya pasó, asumir el próximo año
    if (!m[3] && d < ahora) d = new Date(anio + 1, mes, dia);
    if (!isNaN(d.getTime()) && d.getDate() === dia) return d;
  }
  return null;
}

function formatearFecha(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dia}`;
}

// Calcula fechaInicio/fechaFin para la reserva (BUG-10).
function calcularFechasReserva(fechaTexto, dias) {
  const inicio = parsearFecha(fechaTexto);
  const nDias = parseInt(dias, 10);
  if (inicio) {
    const fechaInicio = formatearFecha(inicio);
    if (Number.isInteger(nDias) && nDias > 0) {
      const fin = new Date(inicio);
      fin.setDate(fin.getDate() + nDias);
      return { fechaInicio, fechaFin: formatearFecha(fin) };
    }
    return { fechaInicio, fechaFin: '' };
  }
  // No se pudo parsear: conservar el texto original
  return { fechaInicio: fechaTexto || 'Por confirmar', fechaFin: '' };
}

// Extrae nombre, cédula, fechas y vehículo del historial acumulado.
// `telefono` se usa para no confundir el número del cliente con su cédula (BUG-11).
function extraerDatos(historial, telefono = '') {
  const datos = {};

  const matchNombre = /(?:nombre completo es|me llamo|soy|nombre[:\s]+)([A-ZÁÉÍÓÚÜÑa-záéíóúüñ][a-záéíóúüñA-ZÁÉÍÓÚÜÑ\s]{3,40})/i.exec(historial);
  if (matchNombre) datos.nombre = matchNombre[1].trim();

  // Cédula: 1) contexto explícito  2) número suelto que no sea el teléfono ni un celular
  const matchCedulaCtx = /(?:c[eé]dula|c\.?\s*c\.?|documento|identificaci[oó]n)[\s:]*(?:n[°º.]?\s*)?(\d{6,12})/i.exec(historial);
  if (matchCedulaCtx) {
    datos.cedula = matchCedulaCtx[1];
  } else {
    const telDigits = String(telefono).replace(/\D/g, '');
    const candidatos = historial.match(/\b\d{7,10}\b/g) || [];
    const cedula = candidatos.find(n => {
      if (n === telDigits) return false;            // es el teléfono completo
      if (telDigits && telDigits.endsWith(n)) return false; // teléfono sin código país (57...)
      if (n.length === 10 && n.startsWith('3')) return false; // celular colombiano
      return true;
    });
    if (cedula) datos.cedula = cedula;
  }

  // Vehículo mencionado
  const vehiculos = ['Kwid','Picanto','Logan','Sandero','Joy','Versa','Onix','Mazda 2','Tracker','Qashqai','Duster','CX5','Captiva','Montero','Fortuner','TXL','4Runner'];
  for (const v of vehiculos) {
    if (historial.toLowerCase().includes(v.toLowerCase())) {
      datos.vehiculo = v;
      break;
    }
  }

  // Días de renta
  const matchDias = /(\d+)\s*d[íi]as?/i.exec(historial);
  if (matchDias) datos.dias = matchDias[1];

  // Fecha explícita: dd/mm[/yyyy] o "DD de MES [de YYYY]"
  const matchFecha = /(\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?|\d{1,2}\s+de\s+[a-záéíóú]+(?:\s+de\s+\d{4})?)/i.exec(historial);
  if (matchFecha) datos.fecha = matchFecha[1].trim();

  return datos;
}

// Detecta si el bot acaba de dar el resumen final de reserva o cita.
// Requiere los 5 campos obligatorios para evitar falsos positivos por keywords sueltas.
function detectarResumenFinal(textoBot) {
  const tieneNombre   = /nombre[:\s]+[\wáéíóúüñ\s]{3,}/i.test(textoBot);
  const tieneCedula   = /c[eé]dula[:\s]+\d{7,12}/i.test(textoBot);
  const tieneVehiculo = /veh[ií]culo[:\s]+[\wáéíóúü\s]{3,}/i.test(textoBot);
  const tieneFecha    = /fecha[:\s]|\d{1,2}\s+de\s+\w+|\d{1,2}[\/\-]\d{1,2}/i.test(textoBot);
  const tieneDias     = /d[ií]as?[:\s]+\d{1,2}/i.test(textoBot);

  const esReserva = tieneNombre && tieneCedula && tieneVehiculo && tieneFecha && tieneDias;

  const lower = textoBot.toLowerCase();
  const esCita = lower.includes('cita agendada') ||
    lower.includes('cita confirmada') ||
    (lower.includes('nombre:') && lower.includes('fecha cita'));

  return { esReserva, esCita };
}

async function procesarRegistro(idUsuario, telefono, mensajeUsuario, respuestaBot, historialCompleto) {
  const estado = obtenerEstado(idUsuario);
  const intento = detectarIntento(mensajeUsuario);

  // Detectar inicio de proceso
  if (intento && estado.fase === 'conversando') {
    guardarEstado(idUsuario, { fase: `recopilando_${intento}`, datos: { telefono } });
    logger.info(`[ConvManager] ${idUsuario} inició proceso de ${intento}`);
    return;
  }

  const { esReserva, esCita } = detectarResumenFinal(respuestaBot);

  if (esReserva && estado.fase === 'recopilando_reserva') {
    const datos = extraerDatos(historialCompleto, telefono);
    logger.audit('RESERVATION_ATTEMPT', { usuario: idUsuario, nombre: datos.nombre, vehiculo: datos.vehiculo, cedula: datos.cedula ? 'present' : 'missing' });
    logger.info(`[ConvManager] Registrando reserva: ${JSON.stringify(datos)}`);
    const { fechaInicio, fechaFin } = calcularFechasReserva(datos.fecha, datos.dias);
    const nDias = parseInt(datos.dias, 10);
    await registrarReserva({
      nombre: datos.nombre || 'Por confirmar',
      cedula: datos.cedula || 'Por confirmar',
      telefono,
      vehiculo: datos.vehiculo || 'Por confirmar',
      fechaInicio,
      fechaFin,
      notas: `Bot WhatsApp${Number.isInteger(nDias) && nDias > 0 ? ` — ${nDias} día(s)` : ''}`,
    });
    guardarEstado(idUsuario, { fase: 'conversando', datos: {} });
  }

  if (esCita && estado.fase === 'recopilando_cita') {
    const datos = extraerDatos(historialCompleto, telefono);
    logger.info(`[ConvManager] Registrando cita: ${JSON.stringify(datos)}`);
    await registrarCita({
      nombre: datos.nombre || 'Por confirmar',
      telefono,
      fechaCita: datos.fecha || 'Por confirmar',
      horaCita: 'Por confirmar',
      proposito: 'Visita a oficina',
    });
    guardarEstado(idUsuario, { fase: 'conversando', datos: {} });
  }
}

function marcarEscalado(idUsuario) {
  guardarEstado(idUsuario, { fase: 'escalado', datos: {} });
}

function resetConversacion(idUsuario) {
  estados.delete(idUsuario);
}

module.exports = { procesarRegistro, marcarEscalado, resetConversacion, obtenerEstado, extraerDatos, parsearFecha, calcularFechasReserva, detectarResumenFinal };
