import mongoose from 'mongoose';
import { env } from './env';

let replicaSetSupported = false;

export function isReplicaSetSupported(): boolean {
  return replicaSetSupported;
}

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });

  try {
    const adminDb = connection.connection.db?.admin();
    if (adminDb) {
      const hello = await adminDb.command({ hello: 1 });
      replicaSetSupported = Boolean(hello.setName);
    }
  } catch {
    replicaSetSupported = false;
  }

  if (env.NODE_ENV !== 'test') {
    console.log(
      `[DB] Connected to MongoDB (${connection.connection.name}) | ReplicaSet=${replicaSetSupported}`
    );
  }

  return connection;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export async function runWithOptionalTransaction<T>(
  operation: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  if (!replicaSetSupported) {
    return operation(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
