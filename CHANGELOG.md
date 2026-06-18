# Changelog — Bot Renta Motor Ltda

Registro de cambios del bot de WhatsApp.

## Mejoras de operación y calidad

### Healthcheck de conexión
- `whatsapp.js`: avisa por WhatsApp al asesor cuando el bot arranca ("🟢 Bot en línea") o se reconecta ("🟢 Bot reconectado"); auditoría `WA_READY` / `WA_DISCONNECTED`; heartbeat cada 10 min que registra el estado de conexión. (Estando caído no puede notificar por WhatsApp; eso queda en logs.)

### Deduplicación de mensajes
- `whatsapp.js`: ignora mensajes con el mismo ID dentro de 10 min, para no responder ni registrar reservas dos veces tras una reconexión de WhatsApp.

### Tests automatizados (`npm test`)
- Suite con `node:test` (sin dependencias nuevas): 30 tests sobre seguridad (anti-inyección, rate limit, autorización del asesor), validación de reservas, extracción de cédula/fechas, escalado `[ESCALAR]` y catálogo/imágenes.
- `guardrails.js`: el `setInterval` de rate-limit ahora usa `.unref()` (para que los tests cierren limpio); igual los nuevos intervals de healthcheck y deduplicación.
- Seguridad: ampliado el patrón anti-inyección para atrapar "ignore all previous instructions" (varias palabras intermedias), antes no se detectaba.
- Exportadas `validarDatosReserva` (sheets.js) y `detectarResumenFinal` (conversationManager.js) para poder testearlas.

## [No publicado] — Preparación para producción

### Despliegue (VPS Contabo)
- Agregado `ecosystem.config.js` (PM2: política de reinicios, soporte multi-cliente).
- Agregado `scripts/vps-setup.sh` (instala Node 20, dependencias de Chromium/Puppeteer, PM2).
- Agregado `scripts/google-sheets-setup.md` (guía paso a paso para `credentials.json`).
- `.gitignore` actualizado: excluye `.env`, `clients/**/.env`, `credentials.json`, `.wwebjs_auth/`, `.wwebjs_cache/`, `logs/`.

### Seguridad (principios Kagenti)
- `sheets.js`: `valueInputOption` cambiado de `USER_ENTERED` a `RAW` (evita inyección de fórmulas) + `validarDatosReserva()` (whitelist de vehículos, cédula numérica, anti-fórmula). No se escribe nada que no pase validación.
- `guardrails.js`: +8 patrones de inyección modernos (from now on, decode, Unicode invisible, base64, etc.) + `autorizarNotificacionAsesor()` (valida el teléfono antes de notificar al asesor).
- `conversationManager.js`: `detectarResumenFinal()` ahora exige los 5 campos (nombre + cédula + vehículo + fecha + días) para evitar registros falsos.
- `logger.js`: `logger.audit()` que escribe en `logs/audit.log` (usuario hasheado por privacidad). Eventos: `SHEETS_WRITE_AUTHORIZED/BLOCKED`, `ADVISOR_NOTIFIED/BLOCKED`, `MEDIA_RECEIVED`, `RESERVATION_ATTEMPT`.

### Correcciones de bugs
- **BUG-01** `claude.js`: rollback del mensaje en el historial cuando la API falla, para no dejar dos roles `user` seguidos que bloqueaban la conversación para siempre.
- **BUG-02** `claude.js`: escalado al asesor robusto mediante marcador técnico `[ESCALAR]` (en vez de coincidencia frágil de texto). Se quita el marcador antes de enviar al cliente.
- **BUG-03** `sessionCleanup.js` (nuevo): limpieza por inactividad (TTL 2h) de los Maps de conversación (`conversaciones`, `historialTexto`, `estados`) para evitar fuga de memoria.
- **BUG-04** lockfile (`package-lock.json`) sincronizado para que `npm ci` funcione en el VPS.
- **BUG-05** `whatsapp.js`: acusa recibo de mensajes sin texto (foto, nota de voz, sticker). Crítico para la foto de la licencia.
- **BUG-06** `imagenes.js`: el Mazda 2 ya no muestra la foto del CX5 (cae a solo texto si no hay imagen propia).
- **BUG-07** `catalogo.js`: la palabra "ver" ya no dispara el envío de foto ni corta la conversación real del cliente.
- **BUG-08** teléfonos centralizados en `INFO_EMPRESA` (catalogo.js); eliminados los hardcodeados en `claude.js` y `whatsapp.js`.
- **BUG-09** `package.json`: eliminada la dependencia muerta `express`; `whatsapp-web.js` actualizado a `^1.34.7`.
- **BUG-10** `conversationManager.js`: fechas de reserva reales (parseo de `dd/mm/yyyy` y `DD de MES`; `fechaFin = fechaInicio + días`).
- **BUG-11** `conversationManager.js`: extracción de cédula contextual (no confunde el celular del cliente con su cédula).
- **BUG-12** `index.js`: handler de `SIGTERM` que cierra Chromium (evita procesos zombie bajo PM2).
- **BUG-13** `index.js`: `uncaughtException` ahora hace `process.exit(1)` para que PM2 reinicie limpio.
- **BUG-14** `whatsapp.js`: reconexión con backoff exponencial (5s→5min) y detección de logout (avisa que hay que re-escanear el QR).
- **BUG-15** `whatsapp.js`: `resetConversacion()` al escalar, para no dejar estado de fase huérfano.
- **BUG-16** `index.js`: valida el formato de `ADVISOR_PHONE` al arrancar (solo dígitos con código país).

### Scraper de imágenes
- `imagenes.js`: exporta `KEYWORDS` (lista de vehículos con sus palabras clave y nombre de archivo canónico).
- `scraper-imagenes.js`: `asignarImagenesAVehiculos()` asocia cada imagen descargada a su vehículo, la guarda con el nombre canónico (`kwid.png`, etc.) y reporta los vehículos sin imagen.
- `setup-cliente.js`: muestra al final del onboarding los vehículos sin foto, para pedírselos al cliente.

### Comportamiento
- El bot funciona 24/7 y registra reservas a cualquier hora. El asesor humano revisa el Google Sheet para ver las reservas del día. (No se envían mensajes de "horario de oficina".)
