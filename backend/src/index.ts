import { app } from './app';
import { config } from './config';

const PORT = config.port;

const server = app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` InsureCore Enterprise Insurance REST API Active`);
  console.log(` Port: ${PORT} | Environment: ${config.env}`);
  console.log(` Health: http://localhost:${PORT}/health`);
  console.log(` Personas: http://localhost:${PORT}/api/auth/personas`);
  console.log(`====================================================`);
});

process.on('SIGTERM', () => {
  console.log('[System] SIGTERM received. Gracefully shutting down...');
  server.close(() => {
    console.log('[System] Process terminated.');
  });
});
