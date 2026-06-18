'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { detectarPeticionVehiculo, obtenerVehiculo } = require('../src/data/catalogo');
const { buscarImagenVehiculo, IMAGENES } = require('../src/data/imagenes');

test('"quiero ver precios del Onix" NO dispara foto (BUG-07)', () => {
  assert.strictEqual(detectarPeticionVehiculo('quiero ver precios del Onix'), null);
});

test('"foto del Onix" sí detecta el vehículo', () => {
  const r = detectarPeticionVehiculo('foto del Onix');
  assert.ok(r);
  assert.strictEqual(r.nombre, 'Chevrolet Onix');
});

test('"muéstrame el Mazda 2" detecta Mazda 2', () => {
  const r = detectarPeticionVehiculo('muéstrame el mazda 2');
  assert.ok(r);
  assert.strictEqual(r.nombre, 'Mazda 2');
});

test('Mazda 2 NO apunta a la imagen del CX5 (BUG-06)', () => {
  assert.ok(!IMAGENES.mazda2.endsWith('cx5.png'));
  assert.ok(IMAGENES.mazda2.endsWith('mazda2.png'));
});

test('buscarImagenVehiculo resuelve por keyword', () => {
  assert.strictEqual(buscarImagenVehiculo('me interesa la tracker').nombre, 'Chevrolet Tracker');
});

test('obtenerVehiculo devuelve datos del catálogo', () => {
  const v = obtenerVehiculo('Mazda 2');
  assert.ok(v);
  assert.strictEqual(v.transmision, 'Automático');
});
