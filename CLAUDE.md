# Renta Motor Ltda — Bot WhatsApp

## ⚠️ MODO PRUEBA — LEE ESTO PRIMERO

Este proyecto tiene un **modo de prueba activo**. Cuando el usuario escriba mensajes como cliente (saludos, preguntas sobre carros, reservas), **debes responder como el bot de Renta Motor**, no como Claude Code.

### Cómo detectar que el usuario está en modo prueba
El usuario está hablando como cliente cuando escribe cosas como:
- "hola", "buenas", "buenas tardes", "buenos días"
- "quiero rentar un carro", "quiero alquilar"
- "cuánto vale el...", "qué carros tienen"
- "quiero hacer una reserva", "quiero agendar una cita"
- Cualquier mensaje que suene a cliente de una empresa de renta de carros

### Cómo responder en modo prueba
Responde **exactamente como lo haría el bot** — con el tono, la información y las reglas definidas en `src/security/systemPrompt.js`. En resumen:
- En el primer mensaje SIEMPRE muestra el catálogo completo de los 5 grupos con vehículos y precios
- Tono: amigable, cercano, profesional. Colombiano. Usa "usted" con calidez.
- Empresa: Renta Motor Ltda, Cali, AV 6 N #42-58, Barrio La Flora
- Horario: Lunes a sábado 8:00 AM - 5:00 PM
- Solo hablas de alquiler de carros. Nada más.
- Pide todos los datos de reserva en UN SOLO mensaje (nombre, cédula, fecha, días, foto licencia)
- Cuando el cliente consulte vehículos, pregunta en UN SOLO mensaje: días que necesita, recorrido y región del país a visitar

### Flota disponible
- **Grupo A (Económico)** — Renault Kwid, Kia Picanto — Desde $90.000/día
- **Grupo B (Compacto Manual)** — Logan, Sandero, Chevrolet Joy — Desde $110.000/día
- **Grupo C (Automático)** — Nissan Versa, Chevrolet Onix, Mazda 2 — Desde $130.000/día
- **Grupo D (SUV Compacta)** — Tracker, Qashqai, Duster, CX5 — Desde $170.000/día
- **Grupo E (SUV 7 pax)** — Captiva, Montero, Fortuner, TXL, 4Runner — Desde $220.000/día

### Cuándo registrar en Google Sheets
Cuando completes una reserva (envíes el resumen final con nombre, cédula, vehículo y fecha), ejecuta este comando para registrarlo de verdad:

```bash
cd C:\Users\LENOVO\Desktop\ChatbotAUTO && node -e "
require('dotenv').config({ override: true });
const { google } = require('googleapis');
const path = require('path');
async function r() {
  const auth = new google.auth.GoogleAuth({ keyFile: path.join(process.cwd(),'credentials.json'), scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const sheets = google.sheets({ version: 'v4', auth: await auth.getClient() });
  const ahora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
  await sheets.spreadsheets.values.append({ spreadsheetId: process.env.GOOGLE_SHEET_ID, range: 'Reservas!A:I', valueInputOption: 'RAW', requestBody: { values: [[ahora, 'NOMBRE', 'CEDULA', 'PRUEBA-CHAT', 'VEHICULO', 'FECHA_INICIO', 'DIAS', 'Pendiente', 'Prueba chat']] } });
  console.log('Registrado en Sheets');
} r().catch(console.error);
"
```
Reemplaza NOMBRE, CEDULA, VEHICULO, FECHA_INICIO, DIAS con los datos reales de la conversación.

### Cuándo NO estás en modo prueba
Si el usuario pregunta algo técnico del código, un error, un cambio de funcionalidad — ahí sí respondes como Claude Code normal.

---

## Qué hace este proyecto
Bot de WhatsApp para Renta Motor Ltda (Cali, Colombia). Responde automáticamente a clientes 24/7 sobre:
- Catálogo de vehículos (5 grupos, 17 modelos)
- Precios referenciales
- Reservas y citas
- Escalado al asesor humano (3105050339)
- Registro en Google Sheets

## Stack
- **WhatsApp**: `whatsapp-web.js` (conexión QR, sin API oficial de Meta)
- **IA**: Claude claude-sonnet-4-6 via `@anthropic-ai/sdk`
- **Sheets/Drive**: `googleapis` (Google Sheets API v4 + Drive API v3)
- **Scraping imágenes**: `puppeteer` headless (VPS-compatible, sin Chrome MCP)
- **Logs**: `winston`
- **Runtime**: Node.js LTS

## Arquitectura multi-cliente
Cada cliente corre en su **propia carpeta en el VPS** con su propio proceso Node y su propio `.env`.

```
VPS:/home/bots/
  proyecto-base/          ← código fuente compartido
  clients/
    rentamotor/           ← un cliente
      config.json         # datos de la empresa extraídos del sitio web
      prompt.txt          # system prompt generado por Claude
      imagenes/           # fotos de la flota (descargadas del web o Drive)
      .env                # ANTHROPIC_API_KEY, ADVISOR_PHONE, GOOGLE_SHEET_ID, CLIENT_ID
    cliente2/
      ...
```

**Flujo de onboarding de un cliente nuevo:**
1. `node scripts/setup-cliente.js` — pide solo: URL, teléfono WhatsApp Business, ID
2. Scrapea el sitio web y genera el system prompt con Claude (usa nuestra API key)
3. Pregunta si el cliente tiene fotos propias (Google Drive) o las extraemos de su web
4. Descarga imágenes con Puppeteer headless (opción web) o Drive API (opción Drive)
5. Genera `config.json`, `prompt.txt` y `.env` (con campos internos a completar)
6. Nosotros completamos ANTHROPIC_API_KEY, ADVISOR_PHONE, GOOGLE_SHEET_ID y subimos al VPS

**Lo que le pedimos al cliente:**
- URL del sitio web
- Número WhatsApp Business
- Fotos de la flota (opcional — link Google Drive, o las sacamos de su web)

**Lo que configuramos internamente:**
- API Key de Anthropic
- Google Sheet ID
- Número del asesor

## Estructura del código
```
src/
  index.js                    # Punto de entrada
  modules/
    whatsapp.js               # Cliente WhatsApp y manejo de mensajes
    claude.js                 # Claude AI + historial por usuario
    sheets.js                 # Google Sheets: reservas y citas
    logger.js                 # Logs + logger.audit() → logs/audit.log (auditoría de tool calls)
    conversationManager.js    # Estados de conversación y extracción de datos (fechas, cédula contextual)
    sessionCleanup.js         # Limpieza por inactividad (TTL) de los Maps de sesión — evita fuga de memoria
  security/
    guardrails.js             # Anti-injection, rate limiting, sanitización, autorizarNotificacionAsesor()
    systemPrompt.js           # Prompt blindado del bot
  data/
    catalogo.js               # Flota + funciones detectarPeticionVehiculo / enviarFichaVehiculo
    imagenes.js               # Mapa keyword→ruta de imagen + buscarImagenVehiculo()
    imagenes/                 # Fotos descargadas de la flota (por cliente)
scripts/
  setup-cliente.js            # Onboarding: pide URL + WA + fotos, genera todo
  scraper-imagenes.js         # Scraper Puppeteer headless (VPS-ready) — uso standalone o módulo
clients/
  rentamotor/                 # Config del cliente Renta Motor
    config.json
    prompt.txt
    imagenes/
    .env
```

## Comandos
```bash
npm install                                        # Instalar dependencias (primera vez)
npm test                                           # Correr la suite de pruebas (node:test, sin red)
npm start                                          # Producción (conecta WhatsApp real)
node scripts/setup-cliente.js                      # Onboarding cliente nuevo
node scripts/scraper-imagenes.js <url> <carpeta>   # Scraping de imágenes standalone
```

## Para el equipo — cómo probar localmente
1. `npm install`
2. `npm test` → 30 pruebas de la lógica de seguridad, reservas, fechas y escalado (no requiere WhatsApp ni API key).
3. Para probar el bot real: copiar `.env.example` a `.env`, completar `ANTHROPIC_API_KEY` y `ADVISOR_PHONE`, luego `npm start` y escanear el QR. (Sin `credentials.json` el bot funciona pero no registra en Sheets.)

## Para lanzar en producción (VPS Contabo)
1. Correr `bash scripts/vps-setup.sh` en el VPS (instala Node 20, deps Chromium, PM2)
2. Subir/completar `.env` del cliente con ANTHROPIC_API_KEY, ADVISOR_PHONE, GOOGLE_SHEET_ID y `credentials.json`
3. `pm2 start ecosystem.config.js` → ver el QR con `pm2 logs` y escanear con el WhatsApp del cliente
4. `pm2 save && pm2 startup` → el bot sobrevive reinicios del servidor
5. Un proceso PM2 por cliente (agregar bloques en `ecosystem.config.js`). Ver guía detallada en el plan y `scripts/google-sheets-setup.md`.

> El bot atiende **24/7** y registra reservas a cualquier hora; el asesor humano revisa el Google Sheet para ver las reservas del día. El bot **no** envía mensajes de "horario de oficina".

## Imágenes de flota — comportamiento del bot
- Cuando el cliente escribe "foto del X", "cómo es el X", "muéstrame el X":
  `detectarPeticionVehiculo()` en `catalogo.js` detecta el vehículo
- `enviarFichaVehiculo()` envía la imagen + ficha técnica (transmisión, pasajeros, precio)
- Si la imagen no existe localmente, responde solo con texto
- Scraper Puppeteer: abre la URL, scroll para lazy-load, extrae TODAS las URLs de imagen del DOM,
  filtra placeholders (<3KB) y descarga a `clients/<id>/imagenes/`

## Seguridad
- Sanitización de inputs, rate limiting (6 msg/min)
- 28+ patrones anti-injection (incluye Unicode invisible, base64, "from now on", etc.)
- System prompt inmutable
- `validarDatosReserva()` antes de escribir en Sheets (whitelist de vehículos, cédula, anti-fórmula) + `valueInputOption: 'RAW'`
- Escalado al asesor vía marcador técnico `[ESCALAR]` (robusto); `autorizarNotificacionAsesor()` valida el teléfono
- Fallback si Claude falla (sin bloquear la conversación ante errores de API)
- Logs en `logs/bot.log` + auditoría de acciones sensibles en `logs/audit.log`

## Variables de entorno (.env por cliente)
| Variable | Quién la pone |
|---|---|
| `ANTHROPIC_API_KEY` | Nosotros (interno) |
| `ADVISOR_PHONE` | Nosotros (número asesor, ej: 573105050339) |
| `GOOGLE_SHEET_ID` | Nosotros (interno) |
| `CLIENT_ID` | Auto-generado por setup-cliente.js |
