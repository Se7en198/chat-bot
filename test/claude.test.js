'use strict';

// El constructor de Anthropic necesita una key pero no llama a la red al cargar.
process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || 'sk-test';

const { test } = require('node:test');
const assert = require('node:assert');
const { procesarMarcadorEscalado, detectarEscalado } = require('../src/modules/claude');

test('mensaje normal no escala y queda intacto', () => {
  const r = procesarMarcadorEscalado('Con gusto le ayudo 😊');
  assert.strictEqual(r.escalar, false);
  assert.strictEqual(r.texto, 'Con gusto le ayudo 😊');
});

test('marcador [ESCALAR] escala y se elimina del texto', () => {
  const r = procesarMarcadorEscalado('Lo comunico con un asesor.\n[ESCALAR]');
  assert.strictEqual(r.escalar, true);
  assert.ok(!r.texto.includes('ESCALAR'));
});

test('marcador con espacios internos también funciona', () => {
  const r = procesarMarcadorEscalado('Un asesor lo contactará. [ ESCALAR ]');
  assert.strictEqual(r.escalar, true);
});

test('solo el marcador usa mensaje por defecto', () => {
  const r = procesarMarcadorEscalado('[ESCALAR]');
  assert.strictEqual(r.escalar, true);
  assert.ok(r.texto.toLowerCase().includes('asesores'));
});

test('detectarEscalado por palabras clave del usuario', () => {
  assert.strictEqual(detectarEscalado('quiero hablar con una persona'), true);
  assert.strictEqual(detectarEscalado('cuánto vale el carro'), false);
});
