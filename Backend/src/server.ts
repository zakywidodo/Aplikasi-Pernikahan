import { createApp } from './app';
import { env } from './config/env';
import { checkDbHealth, pool } from './db';

async function start() {
  try {
    await checkDbHealth();
    console.log('[DB] Koneksi PostgreSQL berhasil terhubung.');
  } catch (err) {
    console.error(
      '[DB] Peringatan: gagal terhubung ke PostgreSQL saat startup:',
      err instanceof Error ? err.message : err,
    );
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[Server] Wedding Budget API berjalan di http://localhost:${env.PORT}`);
    console.log(`[Swagger] Dokumentasi API tersedia di http://localhost:${env.PORT}/api-docs`);
  });

  const shutdown = async () => {
    console.log('[Server] Mematikan server...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
