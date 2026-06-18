'use strict';

module.exports = {
  apps: [
    {
      name: 'rentamotor-bot',
      script: 'src/index.js',
      env: {
        CLIENT_ID: 'rentamotor',
        NODE_ENV: 'production',
      },
      restart_delay: 5000,
      max_restarts: 10,
      exp_backoff_restart_delay: 100,
      out_file: 'logs/pm2-out.log',
      error_file: 'logs/pm2-err.log',
      merge_logs: true,
    },
    // Para agregar un cliente nuevo, copiar el bloque de arriba y cambiar name y CLIENT_ID:
    // {
    //   name: 'cliente2-bot',
    //   script: 'src/index.js',
    //   env: { CLIENT_ID: 'cliente2', NODE_ENV: 'production' },
    //   restart_delay: 5000,
    //   max_restarts: 10,
    //   exp_backoff_restart_delay: 100,
    //   out_file: 'logs/cliente2-out.log',
    //   error_file: 'logs/cliente2-err.log',
    //   merge_logs: true,
    // },
  ],
};
