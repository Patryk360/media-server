require('dotenv').config({ quiet: true });
const path = require('path');
const { createApp } = require('./app');

const parsePositiveInteger = (value, fallbackValue) => {
  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue > 0 ? parsedValue : fallbackValue;
};

const startServer = () => {
  const authUser = process.env.ADMIN_USERNAME?.trim();
  const authPass = process.env.ADMIN_PASSWORD;
  if (!authUser || !authPass) {
    console.error('Brak ADMIN_USERNAME lub ADMIN_PASSWORD. Ustaw obie zmienne w pliku .env przed uruchomieniem serwera.');
    process.exit(1);
  }
  const serverPort = parsePositiveInteger(process.env.PORT, 8080);
  if (serverPort > 65535) {
    console.error('Zmienna PORT ma nieprawidłową wartość.');
    process.exit(1);
  }
  const mediaDir = process.env.MEDIA_DIR
    ? path.resolve(process.env.MEDIA_DIR)
    : path.join(__dirname, 'media');
  const app = createApp({
    authUser,
    authPass,
    mediaDir,
    uploadMaxFileSize: parsePositiveInteger(process.env.UPLOAD_MAX_FILE_SIZE_BYTES, 2 * 1024 * 1024 * 1024),
    uploadMaxFiles: parsePositiveInteger(process.env.UPLOAD_MAX_FILES, 50)
  });
  const server = app.listen(serverPort, '0.0.0.0', () => {
    console.log(`Server listening on port ${serverPort}`);
  });
  let isShuttingDown = false;
  const shutdownServer = (signalName) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`Received ${signalName}, shutting down`);
    server.close(() => {
      process.exit(0);
    });
    server.closeIdleConnections?.();
    setTimeout(() => {
      server.closeAllConnections?.();
      process.exit(1);
    }, 10000).unref();
  };
  process.on('SIGTERM', () => shutdownServer('SIGTERM'));
  process.on('SIGINT', () => shutdownServer('SIGINT'));
  return server;
};

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
