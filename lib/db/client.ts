import { MongoClient, type Db } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI!;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME!;

if (!MONGODB_URI) {
  throw new Error('Environment variable MONGODB_URI is not set');
}
if (!MONGODB_DB_NAME) {
  throw new Error('Environment variable MONGODB_DB_NAME is not set');
}

/**
 * Global cached client to prevent multiple connections in development
 * (Next.js hot reloads would otherwise create a new client on every reload)
 */
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

const options = {
  maxPoolSize: 10,
  minPoolSize: 2,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
};

if (process.env.NODE_ENV === 'development') {
  // In development, use the global variable so the connection
  // is reused between hot reloads.
  if (!global._mongoClientPromise) {
    client = new MongoClient(MONGODB_URI, options);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  // In production, do not use a global variable.
  client = new MongoClient(MONGODB_URI, options);
  clientPromise = client.connect();
}

/**
 * Returns the MongoDB database instance.
 * Uses a cached connection throughout the application lifecycle.
 */
export async function getDatabase(): Promise<Db> {
  const mongoClient = await clientPromise;
  return mongoClient.db(MONGODB_DB_NAME);
}

export default clientPromise;
