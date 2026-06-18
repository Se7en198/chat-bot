'use strict';

// Catálogo oficial extraído de rentamotorltda.com
// Los precios son referenciales - el asesor confirma la tarifa exacta según disponibilidad y fechas

const CATALOGO = {
  grupoA: {
    nombre: 'Grupo A — Económico',
    descripcion: 'Ideal para movilizarse en la ciudad con el mejor precio',
    vehiculos: [
      { modelo: 'Renault Kwid', pasajeros: 5, transmision: 'Manual', caracteristicas: ['Económico en gasolina', 'Fácil de parquear', 'Ideal ciudad'] },
      { modelo: 'Kia Picanto', pasajeros: 5, transmision: 'Manual', caracteristicas: ['Económico en gasolina', 'Compacto', 'Ideal ciudad'] },
    ],
    precioReferencial: 'Desde $90.000 COP/día',
  },
  grupoB: {
    nombre: 'Grupo B — Compacto',
    descripcion: 'Comodidad y espacio para viajes cortos y largos',
    vehiculos: [
      { modelo: 'Renault Logan', pasajeros: 5, transmision: 'Manual', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla LCD', 'Maletero amplio'] },
      { modelo: 'Renault Sandero', pasajeros: 5, transmision: 'Manual', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Radio Bluetooth'] },
      { modelo: 'Chevrolet Joy', pasajeros: 5, transmision: 'Manual', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Radio Bluetooth'] },
    ],
    precioReferencial: 'Desde $110.000 COP/día',
  },
  grupoC: {
    nombre: 'Grupo C — Mediano / Automático',
    descripcion: 'Comodidad automática para cualquier tipo de viaje',
    vehiculos: [
      { modelo: 'Nissan Versa', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Radio Bluetooth'] },
      { modelo: 'Chevrolet Onix', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT'] },
      { modelo: 'Mazda 2', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT'] },
    ],
    precioReferencial: 'Desde $130.000 COP/día',
  },
  grupoD: {
    nombre: 'Grupo D — SUV Compacta',
    descripcion: 'Potencia y estilo para aventuras dentro y fuera de la ciudad',
    vehiculos: [
      { modelo: 'Chevrolet Tracker', pasajeros: 5, transmision: 'Automático / 4x4', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT', 'Techo solar'] },
      { modelo: 'Nissan Qashqai', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT', 'Techo solar'] },
      { modelo: 'Renault Duster', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT'] },
      { modelo: 'Mazda CX5', pasajeros: 5, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT', 'Techo solar'] },
    ],
    precioReferencial: 'Desde $170.000 COP/día',
  },
  grupoE: {
    nombre: 'Grupo E — SUV Grande / 7 Pasajeros',
    descripcion: 'Máximo confort y capacidad para grupos y viajes familiares',
    vehiculos: [
      { modelo: 'Chevrolet Captiva', pasajeros: 7, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT', 'Techo solar'] },
      { modelo: 'Mitsubishi Montero', pasajeros: 7, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Pantalla TFT', 'Techo solar'] },
      { modelo: 'Toyota Fortuner', pasajeros: 7, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Equipo completo'] },
      { modelo: 'Toyota TXL', pasajeros: 7, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Equipo completo'] },
      { modelo: 'Toyota 4Runner', pasajeros: 7, transmision: 'Automático', caracteristicas: ['Vidrios eléctricos', 'Vidrios polarizados', 'Equipo completo'] },
    ],
    precioReferencial: 'Desde $220.000 COP/día',
  },
};

const INFO_EMPRESA = {
  nombre: 'Renta Motor Ltda',
  slogan: '30 años prestando un servicio de calidad',
  direccion: 'AV 6 N #42-58, Barrio La Flora, Santiago de Cali, Colombia',
  telefono: '+57 (2) 403-8028',
  whatsapp: '+57 318 649-5952',
  email: 'info@rentamotorltda.com',
  horario: 'Lunes a sábado de 8:00 AM a 5:00 PM',
  serviciosAdicionales: [
    'Asistencia en carretera 24/7',
    'Servicio de grúa a nivel nacional',
    'Seguro incluido en todos los vehículos',
    'Mantenimiento preventivo constante',
  ],
  requisitos: [
    'Ser mayor de edad',
    'Cédula de ciudadanía o pasaporte vigente',
    'Licencia de conducción vigente',
    'Tarjeta de crédito',
    'Foto de la licencia (se envía por WhatsApp)',
  ],
  destinos_populares: ['Eje Cafetero', 'Buenaventura', 'Lago Calima', 'Popayán', 'Pasto'],
};

function formatearCatalogo() {
  let texto = '🚗 *FLOTA RENTA MOTOR LTDA*\n';
  texto += '_30 años de calidad en Cali_\n\n';

  for (const [, grupo] of Object.entries(CATALOGO)) {
    texto += `*${grupo.nombre}*\n`;
    texto += `_${grupo.descripcion}_\n`;
    for (const v of grupo.vehiculos) {
      texto += `  • ${v.modelo} (${v.transmision}, ${v.pasajeros} pasajeros)\n`;
    }
    texto += `  💰 ${grupo.precioReferencial}\n\n`;
  }

  texto += '📌 _Los precios varían según fechas y disponibilidad._\n';
  texto += '📌 _Pregunta por tarifas semanales y mensuales._';
  return texto;
}

function obtenerVehiculo(nombre) {
  for (const grupo of Object.values(CATALOGO)) {
    for (const v of grupo.vehiculos) {
      if (v.modelo.toLowerCase().includes(nombre.toLowerCase())) {
        return { ...v, grupo: grupo.nombre, precio: grupo.precioReferencial };
      }
    }
  }
  return null;
}

const { MessageMedia } = require('whatsapp-web.js');
const fs = require('fs');
const { buscarImagenVehiculo } = require('./imagenes');

// Palabras que indican que el cliente quiere VER UNA FOTO de un vehículo.
// Nota: NO se incluye "ver" suelto — es demasiado genérico ("ver precios",
// "a ver") y disparaba el envío de foto cortando la conversación real (BUG-07).
const PALABRAS_FOTO = ['foto', 'fotos', 'imagen', 'imágenes', 'imagenes', 'muéstrame', 'muestrame', 'muéstreme', 'muestreme', 'cómo es', 'como es', 'cómo se ve', 'como se ve', 'quiero ver el', 'quiero ver la'];

/**
 * Detecta si el mensaje pide información visual de un vehículo concreto.
 * @param {string} texto
 * @returns {{ imagen: string, nombre: string } | null}
 */
function detectarPeticionVehiculo(texto) {
  const lower = texto.toLowerCase();
  const pideFoto = PALABRAS_FOTO.some(p => lower.includes(p));
  if (!pideFoto) return null;
  return buscarImagenVehiculo(lower);
}

/**
 * Envía la foto del vehículo por WhatsApp y retorna el texto de ficha.
 * @param {import('whatsapp-web.js').Client} client
 * @param {string} idUsuario
 * @param {{ imagen: string, nombre: string }} vehiculo
 * @returns {Promise<{ texto: string }>}
 */
async function enviarFichaVehiculo(client, idUsuario, vehiculo) {
  const v = obtenerVehiculo(vehiculo.nombre);
  let fichaTexto = `🚗 *${vehiculo.nombre}*\n`;
  if (v) {
    fichaTexto += `📋 Transmisión: ${v.transmision} | ${v.pasajeros} pasajeros\n`;
    fichaTexto += `✨ ${v.caracteristicas.join(' • ')}\n`;
    fichaTexto += `💰 ${v.precio}\n`;
  }
  fichaTexto += `\n¿Le interesa reservarlo? Con gusto le ayudo. 😊`;

  try {
    if (fs.existsSync(vehiculo.imagen)) {
      const media = MessageMedia.fromFilePath(vehiculo.imagen);
      await client.sendMessage(idUsuario, media, { caption: fichaTexto });
      return { texto: '' }; // caption ya va con la imagen
    }
  } catch (err) {
    // Si falla el envío de imagen, cae al texto solo
  }

  return { texto: fichaTexto };
}

module.exports = { CATALOGO, INFO_EMPRESA, formatearCatalogo, obtenerVehiculo, detectarPeticionVehiculo, enviarFichaVehiculo };
