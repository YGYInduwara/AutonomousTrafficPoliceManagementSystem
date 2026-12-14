import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = 'traffic_management';

let cachedConnection: mongoose.Connection | null = null;

export async function getTrafficDB(): Promise<mongoose.Connection> {
  if (cachedConnection && cachedConnection.readyState === 1) {
    return cachedConnection;
  }

  try {
    const conn = await mongoose.createConnection(MONGODB_URI, {
      dbName: DB_NAME,
    });

    cachedConnection = conn;
    console.log('✅ Traffic DB connected to:', DB_NAME);
    return conn;
  } catch (error) {
    console.error('❌ Traffic DB connection error:', error);
    throw error;
  }
}
