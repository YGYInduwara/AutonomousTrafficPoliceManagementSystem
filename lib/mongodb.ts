// Re-export from db.ts for compatibility
// The main database connection logic is in db.ts
import connectDB from './db';

// Export both as named and default export for flexibility
export { connectDB };
export default connectDB;
