# GUÍA DE CONFIGURACIÓN — Renta Motor Bot

## PASO 1 — Variables de entorno

Copia el archivo de ejemplo:
```bash
copy .env.example .env
```

Abre `.env` y llena:
```
ANTHROPIC_API_KEY=sk-ant-...   # Tu clave de Anthropic
ADVISOR_PHONE=573105050339      # Tu número con código de país, sin +
GOOGLE_SHEET_ID=...             # ID de tu Google Sheet (ver Paso 3)
```

**¿Dónde obtienes la API Key de Anthropic?**
→ https://console.anthropic.com → API Keys → Create Key

---

## PASO 2 — Credenciales de Google Sheets

1. Ve a https://console.cloud.google.com
2. Crea un proyecto nuevo (o usa uno existente)
3. Busca "Google Sheets API" → Habilitar
4. Ve a "Credenciales" → "Crear credenciales" → "Cuenta de servicio"
5. Nombre: `rentamotor-bot` → Crear
6. En la cuenta de servicio creada → "Claves" → "Agregar clave" → JSON
7. Descarga el archivo JSON y renómbralo como `credentials.json`
8. Colócalo en la carpeta raíz del proyecto (junto a package.json)

---

## PASO 3 — Google Sheet

1. Ve a https://sheets.google.com → Crea una hoja nueva
2. Nómbrala: `Renta Motor — Reservas y Citas`
3. Copia el ID de la URL:
   - URL: `docs.google.com/spreadsheets/d/ESTE_ES_EL_ID/edit`
   - Pega ese ID en `.env` → `GOOGLE_SHEET_ID=ESTE_ES_EL_ID`
4. Comparte la hoja con el email de la cuenta de servicio:
   - Abre `credentials.json` → copia el valor de `"client_email"`
   - En Google Sheets → compartir → pega ese email → Editor

El bot creará automáticamente las hojas "Reservas" y "Citas" con sus encabezados.

---

## PASO 4 — Instalar dependencias

```bash
npm install
```

---

## PASO 5 — Iniciar el bot

```bash
npm start
```

Verás un código QR en la terminal. Abre WhatsApp en el teléfono 3105050339:
- WhatsApp → Dispositivos vinculados → Vincular dispositivo
- Escanea el QR

El bot queda activo. La sesión se guarda en `.wwebjs_auth/` para no pedir QR cada vez.

---

## PASO 6 — Probar

Envía desde otro número al 3105050339:
- "Hola" → debe responder con el saludo de Renta Motor
- "Quiero ver los carros disponibles" → muestra el catálogo
- "Quiero reservar" → inicia el flujo de reserva

---

## Mantener el bot activo (producción)

Instala PM2 para que el bot se reinicie si hay errores:

```bash
npm install -g pm2
pm2 start src/index.js --name rentamotor-bot
pm2 save
pm2 startup
```

---

## Archivos que NUNCA debes compartir o subir a GitHub
- `.env`
- `credentials.json`
- `.wwebjs_auth/` (sesión de WhatsApp)
