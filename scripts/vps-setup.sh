#!/bin/bash
# Setup inicial para VPS Ubuntu 22.04 LTS — ChatbotAUTO
# Ejecutar como root: bash scripts/vps-setup.sh
set -e

echo "=== [1/6] Actualizando paquetes ==="
apt-get update && apt-get upgrade -y

echo "=== [2/6] Instalando Node.js 20 LTS ==="
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "=== [3/6] Instalando dependencias de Chromium/Puppeteer ==="
apt-get install -y \
  libgtk-3-0 \
  libgconf-2-4 \
  libx11-6 \
  libxss1 \
  libxrandr2 \
  libgbm1 \
  libnss3 \
  libasound2 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libcups2 \
  libdrm2 \
  libxcomposite1 \
  libxdamage1 \
  libxfixes3 \
  libxkbcommon0 \
  libpango-1.0-0 \
  libcairo2 \
  fonts-liberation

echo "=== [4/6] Instalando PM2 globalmente ==="
npm install -g pm2

echo "=== [5/6] Instalando dependencias del proyecto ==="
npm ci --omit=dev

echo "=== [6/6] Creando carpetas necesarias ==="
mkdir -p logs
mkdir -p clients/rentamotor/imagenes

echo ""
echo "✅ Setup completado."
echo ""
echo "Próximos pasos:"
echo "  1. Copiar .env al servidor:          scp .env usuario@IP:/ruta/del/bot/"
echo "  2. Copiar credentials.json:          scp credentials.json usuario@IP:/ruta/del/bot/"
echo "  3. Iniciar el bot:                   pm2 start ecosystem.config.js"
echo "  4. Ver el QR:                        pm2 logs rentamotor-bot"
echo "  5. Escanear QR con WhatsApp del cliente"
echo "  6. Guardar configuración PM2:        pm2 save && pm2 startup"
