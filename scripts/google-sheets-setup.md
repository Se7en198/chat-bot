# Configurar Google Sheets para el Bot

## Qué necesitas al final
- Un archivo `credentials.json` en la raíz del proyecto (en el VPS)
- El ID del Google Sheet donde se registran las reservas (`GOOGLE_SHEET_ID` en `.env`)

---

## Paso 1 — Crear proyecto en Google Cloud Console

1. Ir a https://console.cloud.google.com/
2. Click en el selector de proyectos (arriba a la izquierda) → **Nuevo proyecto**
3. Nombre: `chatbot-rentamotor` (o el que prefieras)
4. Click **Crear**

---

## Paso 2 — Habilitar las APIs necesarias

Con el proyecto seleccionado:

1. Menú izquierdo → **APIs y servicios** → **Biblioteca**
2. Buscar `Google Sheets API` → Click → **Habilitar**
3. Buscar `Google Drive API` → Click → **Habilitar**

---

## Paso 3 — Crear cuenta de servicio y descargar credentials.json

1. Menú izquierdo → **APIs y servicios** → **Credenciales**
2. Click **+ Crear credenciales** → **Cuenta de servicio**
3. Nombre: `bot-rentamotor`
4. Click **Crear y continuar** → **Listo** (los roles opcionales se pueden saltar)
5. En la lista de cuentas de servicio, click en la que acabas de crear
6. Pestaña **Claves** → **Agregar clave** → **Crear clave nueva** → **JSON** → **Crear**
7. Se descarga un archivo `.json` — este es tu `credentials.json`

> ⚠️ Guárdalo en un lugar seguro. No lo subas a GitHub.

---

## Paso 4 — Crear el Google Sheet y compartirlo

1. Ir a https://sheets.google.com/ y crear una hoja nueva
2. Renombrar la primera hoja como `Reservas`
3. En la fila 1, agregar estos encabezados (en orden):
   `Fecha | Nombre | Cédula | Teléfono | Vehículo | Fecha_Inicio | Días | Estado | Notas`
4. Copiar el ID del Sheet desde la URL:
   `https://docs.google.com/spreadsheets/d/**ESTE_ES_EL_ID**/edit`
5. Pegar ese ID en el `.env` como `GOOGLE_SHEET_ID=...`

**Compartir la hoja con la cuenta de servicio:**
1. Click **Compartir** (arriba a la derecha en el Sheet)
2. En el campo de email, pegar el correo de la cuenta de servicio
   (lo encuentras en `credentials.json` como `"client_email": "bot-rentamotor@..."`)
3. Rol: **Editor**
4. Click **Enviar**

---

## Paso 5 — Subir credentials.json al VPS de forma segura

Desde tu máquina Windows, ejecutar en PowerShell o CMD:

```bash
scp credentials.json botuser@IP_DEL_VPS:/opt/chatbot-auto/credentials.json
```

Luego en el VPS, asegurar permisos:

```bash
chmod 600 /opt/chatbot-auto/credentials.json
```

> ✅ Listo. El bot detectará el archivo automáticamente al iniciar.
