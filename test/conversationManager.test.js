'use strict';

process.env.ADVISOR_PHONE = process.env.ADVISOR_PHONE || '573105050339';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  extraerDatos, parsearFecha, calcularFechasReserva, detectarResumenFinal,
} = require('../src/modules/conversationManager');

test('extrae cédula suelta y no confunde el teléfono', () => {
  const d = extraerDatos('Usuario: steven cañaveral\nUsuario: 1130621777', '573001112233');
  assert.strictEqual(d.cedula, '1130621777');
});

test('no toma un celular (10 dígitos, empieza por 3) como cédula', () => {
  const d = extraerDatos('Usuario: mi numero es 3001112233', '573001112233');
  assert.strictEqual(d.cedula, undefined);
});

test('cédula con contexto explícito gana', () => {
  const d = extraerDatos('Usuario: mi cedula es 16789012, llámeme al 3105050339', '573105050339');
  assert.strictEqual(d.cedula, '16789012');
});

test('parsearFecha entiende dd/mm/yyyy', () => {
  const d = parsearFecha('21/06/2026');
  assert.strictEqual(d.getFullYear(), 2026);
  assert.strictEqual(d.getMonth(), 5); // junio = 5
  assert.strictEqual(d.getDate(), 21);
});

test('calcularFechasReserva: fechaFin = fechaInicio + días', () => {
  const r = calcularFechasReserva('21/06/2026', '3');
  assert.strictEqual(r.fechaInicio, '2026-06-21');
  assert.strictEqual(r.fechaFin, '2026-06-24');
});

test('calcularFechasReserva: fecha no parseable conserva el texto', () => {
  const r = calcularFechasReserva('cuando pueda', '5');
  assert.strictEqual(r.fechaInicio, 'cuando pueda');
  assert.strictEqual(r.fechaFin, '');
});

test('detectarResumenFinal exige los 5 campos', () => {
  const completo = 'Nombre: Steven\nCédula: 1130621777\nVehículo: Mazda 2\nFecha: 21 de junio\nDías: 3';
  assert.strictEqual(detectarResumenFinal(completo).esReserva, true);

  const incompleto = 'Nombre: Steven\nVehículo: Mazda 2\nrecogida: mañana';
  assert.strictEqual(detectarResumenFinal(incompleto).esReserva, false);
});
