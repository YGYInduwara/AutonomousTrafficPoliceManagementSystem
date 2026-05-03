import mongoose from 'mongoose';

const MONGODB_URI = process.env.TRAFFIC_MONGODB_URI || 'mongodb+srv://trafficUser:200109Dexler@cluster0.of0sctz.mongodb.net/traffic_management?appName=Cluster0';
const DB_NAME = 'traffic_management';

let cachedConnection: mongoose.Connection | null = null;
let connectionPromise: Promise<mongoose.Connection> | null = null;

export async function getTrafficDB(): Promise<mongoose.Connection> {
  // Return cached connection if it's ready
  if (cachedConnection && cachedConnection.readyState === 1) {
    console.log('📦 Using cached traffic DB connection');
    return cachedConnection;
  }

  // Return existing promise if connection is in progress
  if (connectionPromise) {
    console.log('⏳ Waiting for traffic DB connection promise...');
    return connectionPromise;
  }

  // Create new connection
  console.log('🔌 Creating new traffic DB connection...');
  connectionPromise = (async () => {
    try {
      console.log('Connecting to traffic database:', DB_NAME);
      const conn = await mongoose.createConnection(MONGODB_URI, {
        dbName: DB_NAME,
        maxPoolSize: 10,
        minPoolSize: 2,
      });

      cachedConnection = conn;
      console.log('✅ Traffic DB connected to:', DB_NAME);
      return conn;
    } catch (error) {
      console.error('❌ Traffic DB connection error:', error);
      connectionPromise = null; // Reset promise on error so it can retry
      throw error;
    }
  })();

  return connectionPromise;
}
