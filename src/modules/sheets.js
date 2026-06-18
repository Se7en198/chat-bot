'use strict';

const { google } = require('googleapis');
const path = require('path');
const logger = require('./logger');

// Whitelist de vehículos válidos del catálogo
const VEHICULOS_VALIDOS = [
  'Kwid','Picanto','Logan','Sandero','Joy','Versa','Onix','Mazda 2',
  'Tracker','Qashqai','Duster','CX5','Captiva','Montero','Fortuner','TXL','4Runner',
];

// Caracteres que inician fórmulas en Sheets/Excel
const INICIO_FORMULA = /^[=+\-@]/;

function validarDatosReserva(datos) {
  const { nombre, cedula, vehiculo } = datos;

  if (!nombre || nombre.trim().length < 3)
    throw new Error('nombre_invalido');
  if (INICIO_FORMULA.test(nombre.trim()))
    throw new Error('nombre_formula_injection');

  const cedulaStr = String(cedula || '').trim();
  if (!/^\d{7,12}$/.test(cedulaStr))
    throw new Error('cedula_invalida');

  if (!vehiculo || !VEHICULOS_VALIDOS.some(v => vehiculo.toLowerCase().includes(v.toLowerCase())))
    throw new Error('vehiculo_no_catalogo');

  return true;
}

// ============================================================
// MÓDULO GOOGLE SHEETS
// Registra reservas y citas automáticamente
// Requiere: credentials.json en la raíz del proyecto
// ============================================================

const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const CREDENCIALES_PATH = path.join(process.cwd(), 'credentials.json');

let sheetsClient = null;

async function inicializarSheets() {
  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: CREDENCIALES_PATH,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const authClient = await auth.getClient();
    sheetsClient = google.sheets({ version: 'v4', auth: authClient });
    logger.info('[Sheets] Conexión con Google Sheets establecida ✅');
    await garantizarHojas();
  } catch (error) {
    logger.error(`[Sheets] Error al inicializar: ${error.message}`);
    logger.warn('[Sheets] El bot funcionará sin registro en Sheets. Verifica credentials.json y GOOGLE_SHEET_ID');
  }
}

async function garantizarHojas() {
  if (!sheetsClient) return;
  try {
    const info = await sheetsClient.spreadsheets.get({ spreadsheetId: SHEET_ID });
    const hojas = info.data.sheets.map(h => h.properties.title);

    const hojasFaltantes = [];
    if (!hojas.includes('Reservas')) hojasFaltantes.push({ properties: { title: 'Reservas' } });
    if (!hojas.includes('Citas')) hojasFaltantes.push({ properties: { title: 'Citas' } });

    if (hojasFaltantes.length > 0) {
      await sheetsClient.spreadsheets.batchUpdate({
        spreadsheetId: SHEET_ID,
        requestBody: { requests: hojasFaltantes.map(h => ({ addSheet: h })) },
      });
    }

    // Encabezados de Reservas
    await sheetsClient.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: 'Reservas!A1:I1',
      valueInputOption: 'RAW',
      requestBody: {
        values: [['Fecha Registro', 'Nombre', 'Cédula', 'Teléfono WhatsApp', 'Vehículo', 'Fecha Inicio', 'Fecha Fin', 'Estado', 'Notas']],
      },
    });

    // Encabezados de Citas
    await sheetsClient.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: 'Citas!A1:G1',
      valueInputOption: 'RAW',
      requestBody: {
        values: [['Fecha Registro', 'Nombre', 'Teléfono WhatsApp', 'Fecha Cita', 'Hora Cita', 'Propósito', 'Estado']],
      },
    });

    logger.info('[Sheets] Hojas y encabezados verificados ✅');
  } catch (error) {
    logger.error(`[Sheets] Error al garantizar hojas: ${error.message}`);
  }
}

async function registrarReserva(datos) {
  if (!sheetsClient) {
    logger.warn('[Sheets] Sin conexión — reserva no registrada en Sheets');
    return false;
  }

  const { nombre, cedula, telefono, vehiculo, fechaInicio, fechaFin, notas = '' } = datos;

  try {
    validarDatosReserva({ nombre, cedula, vehiculo });
  } catch (err) {
    logger.audit('SHEETS_WRITE_BLOCKED', { usuario: telefono, razon: err.message, vehiculo, cedula: cedula ? 'present' : 'missing' });
    logger.warn(`[Sheets] Reserva bloqueada por validación: ${err.message}`);
    return false;
  }

  const ahora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });

  try {
    await sheetsClient.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: 'Reservas!A:I',
      valueInputOption: 'RAW',
      requestBody: {
        values: [[ahora, nombre, cedula, telefono, vehiculo, fechaInicio, fechaFin, 'Pendiente confirmación', notas]],
      },
    });
    logger.audit('SHEETS_WRITE_AUTHORIZED', { usuario: telefono, nombre, vehiculo, fechaInicio });
    logger.info(`[Sheets] Reserva registrada: ${nombre} — ${vehiculo}`);
    return true;
  } catch (error) {
    logger.error(`[Sheets] Error al registrar reserva: ${error.message}`);
    return false;
  }
}

async function registrarCita(datos) {
  if (!sheetsClient) {
    logger.warn('[Sheets] Sin conexión — cita no registrada en Sheets');
    return false;
  }

  const { nombre, telefono, fechaCita, horaCita, proposito } = datos;
  const ahora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });

  try {
    await sheetsClient.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: 'Citas!A:G',
      valueInputOption: 'RAW',
      requestBody: {
        values: [[ahora, nombre, telefono, fechaCita, horaCita, proposito, 'Agendada']],
      },
    });
    logger.info(`[Sheets] Cita registrada: ${nombre} — ${fechaCita} ${horaCita}`);
    return true;
  } catch (error) {
    logger.error(`[Sheets] Error al registrar cita: ${error.message}`);
    return false;
  }
}

module.exports = { inicializarSheets, registrarReserva, registrarCita, validarDatosReserva };
