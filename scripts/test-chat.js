'use strict';

// ============================================================
// MODO PRUEBA - Simula conversaciones reales
// Las respuestas usan el prompt real del cliente
// El Google Sheets se escribe de verdad
// Uso: node scripts/test-chat.js
// ============================================================

require('dotenv').config({ override: true });

const readline = require('readline');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Cargar config del cliente de prueba
const clientConfig = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'clients', 'rentamotor.json'), 'utf8')
);

const SHEET_ID = clientConfig.google_sheet_id || process.env.GOOGLE_SHEET_ID;
const CREDENCIALES_PATH = path.join(process.cwd(), 'credentials.json');

// Google Sheets
async function getSheetsClient() {
  const auth = new google.auth.GoogleAuth({
    keyFile: CREDENCIALES_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  const authClient = await auth.getClient();
  return google.sheets({ version: 'v4', auth: authClient });
}

async function registrarEnSheets(tipo, datos) {
  try {
    const sheets = await getSheetsClient();
    const ahora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });

    if (tipo === 'reserva') {
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID,
        range: 'Reservas!A:I',
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [[
            ahora,
            datos.nombre || '',
            datos.cedula || '',
            datos.telefono || 'PRUEBA-CHAT',
            datos.vehiculo || '',
            datos.fechaInicio || '',
            datos.fechaFin || '',
            'Pendiente confirmación',
            'Registrado desde prueba en chat'
          ]]
        }
      });
      console.log('\n✅ [SHEETS] Reserva registrada en Google Sheets');
    } else if (tipo === 'cita') {
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID,
        range: 'Citas!A:G',
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [[
            ahora,
            datos.nombre || '',
            datos.telefono || 'PRUEBA-CHAT',
            datos.fecha || '',
            datos.hora || '',
            datos.proposito || '',
            'Agendada'
          ]]
        }
      });
      console.log('\n✅ [SHEETS] Cita registrada en Google Sheets');
    }
  } catch (e) {
    console.log(`\n❌ [SHEETS] Error: ${e.message}`);
  }
}

// Estado de la conversación de prueba
let estado = { fase: 'conversando', datos: {} };
let historial = [];

function detectarDatosEnMensaje(mensaje) {
  // Cédula
  const cedula = /\b(\d{7,12})\b/.exec(mensaje);
  if (cedula) estado.datos.cedula = cedula[1];

  // Nombre (después de "soy" o "me llamo" o nombre propio largo)
  const nombre = /(?:soy|me llamo|nombre[:\s]+)([A-ZÁÉÍÓÚa-záéíóú][a-záéíóú\s]{3,30})/i.exec(mensaje);
  if (nombre) estado.datos.nombre = nombre[1].trim();

  // Vehículo
  const vehiculos = ['Kwid','Picanto','Logan','Sandero','Joy','Versa','Onix','Mazda 2','Tracker','Qashqai','Duster','CX5','Captiva','Montero','Fortuner','TXL','4Runner'];
  for (const v of vehiculos) {
    if (mensaje.toLowerCase().includes(v.toLowerCase())) estado.datos.vehiculo = v;
  }

  // Días
  const dias = /(\d+)\s*d[íi]as?/i.exec(mensaje);
  if (dias) estado.datos.dias = dias[1];

  // Fecha
  const fecha = /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i.exec(mensaje);
  if (fecha) estado.datos.fecha = fecha[1];
}

async function detectarYRegistrar(respuestaBot) {
  const lower = respuestaBot.toLowerCase();

  if (lower.includes('resumen de reserva') || (lower.includes('nombre:') && lower.includes('vehículo:'))) {
    if (estado.fase === 'recopilando_reserva') {
      await registrarEnSheets('reserva', {
        ...estado.datos,
        fechaInicio: estado.datos.fecha || 'Mañana',
        fechaFin: estado.datos.dias ? `${estado.datos.dias} días` : 'Por confirmar',
      });
      estado = { fase: 'conversando', datos: {} };
    }
  }

  if (lower.includes('cita agendada') || lower.includes('le esperamos el') || (lower.includes('nombre:') && lower.includes('fecha cita'))) {
    if (estado.fase === 'recopilando_cita') {
      await registrarEnSheets('cita', {
        ...estado.datos,
        proposito: 'Visita a oficina',
      });
      estado = { fase: 'conversando', datos: {} };
    }
  }
}

function detectarIntento(mensaje) {
  const lower = mensaje.toLowerCase();
  if (['reservar','reserva','apartar','quiero el carro','quiero rentar','reservarlo','lo quiero'].some(k => lower.includes(k))) {
    estado.fase = 'recopilando_reserva';
  }
  if (['cita','ir a la oficina','visitar','ver el carro','agendar'].some(k => lower.includes(k))) {
    estado.fase = 'recopilando_cita';
  }
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log('\n╔══════════════════════════════════════════╗');
console.log('║  🚗 RENTA MOTOR - MODO PRUEBA ACTIVO    ║');
console.log('║  Escribe como si fueras un cliente       ║');
console.log('║  Los datos SE REGISTRAN en Google Sheets ║');
console.log('║  Escribe "salir" para terminar           ║');
console.log('╚══════════════════════════════════════════╝');
console.log('\n👉 Esperando que Claude responda como bot...\n');
console.log('─'.repeat(50));

rl.on('line', async (input) => {
  const msg = input.trim();
  if (!msg) return;
  if (msg.toLowerCase() === 'salir') { rl.close(); process.exit(0); }

  detectarDatosEnMensaje(msg);
  detectarIntento(msg);
  historial.push({ role: 'user', content: msg });

  console.log(`\n📱 Cliente: ${msg}`);
  console.log('─'.repeat(50));
  console.log('💬 [Escribe la respuesta del bot arriba en el chat de Claude Code]');
  console.log('─'.repeat(50));
});

rl.on('close', () => process.exit(0));
