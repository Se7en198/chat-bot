'use strict';

const winston = require('winston');
const path = require('path');
const crypto = require('crypto');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message }) => `${timestamp} [${level.toUpperCase()}] ${message}`)
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'bot.log'),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

const auditLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, message }) => `${timestamp} ${message}`)
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'audit.log'),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

// Registra eventos de seguridad y autorización de tool calls.
// El usuario se hashea (sha256 primeros 8 chars) para privacidad en los logs.
logger.audit = function auditLog(evento, datos = {}) {
  const { usuario, ...resto } = datos;
  const usuarioHash = usuario
    ? crypto.createHash('sha256').update(String(usuario)).digest('hex').slice(0, 8)
    : 'unknown';
  const payload = JSON.stringify({ usuario: usuarioHash, ...resto });
  auditLogger.info(`[AUDIT] ${evento} | ${payload}`);
};

module.exports = logger;
