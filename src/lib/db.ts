import mongoose from 'mongoose';
import { env } from '@/lib/env';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.mongooseCache || {
  conn: null,
  promise: null,
};

if (!globalThis.mongooseCache) {
  globalThis.mongooseCache = cached;
}

async function connectWithFallback(opts: mongoose.ConnectOptions): Promise<typeof mongoose> {
  try {
    return await mongoose.connect(env.MONGODB_URI, opts);
  } catch (primaryErr) {
    if (env.MONGODB_URI_BACKUP && env.MONGODB_URI_BACKUP !== env.MONGODB_URI) {
      console.warn('[DB] Primary MONGODB_URI failed, trying MONGODB_URI_BACKUP...');
      return await mongoose.connect(env.MONGODB_URI_BACKUP, opts);
    }
    throw primaryErr;
  }
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
      maxPoolSize: 20,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    };

    cached.promise = connectWithFallback(opts);
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}
