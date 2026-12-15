import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { User } from './models/User.model';
import { seedDatabase } from './seed/seed';

async function startServer() {
  await connectDatabase(env.MONGODB_URI);

  if (env.SEED_ON_EMPTY === 'true') {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('[Seed] Empty database detected with SEED_ON_EMPTY=true. Seeding demo data...');
      await seedDatabase();
      console.log('[Seed] Demo database seeded successfully.');
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[Server] MedCore HIMS API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup failure:', err);
  process.exit(1);
});
