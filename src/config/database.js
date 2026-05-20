const mongoose = require('mongoose');

async function connectDB() {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/device_shadow';
    
    await mongoose.connect(uri);
    
    console.log(`[MongoDB] Connected successfully to: ${uri}`);
    
    mongoose.connection.on('error', (error) => {
      console.error('[MongoDB] Connection error:', error);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('[MongoDB] Disconnected');
    });
    
    return mongoose.connection;
  } catch (error) {
    console.error('[MongoDB] Failed to connect:', error);
    throw error;
  }
}

async function disconnectDB() {
  try {
    await mongoose.disconnect();
    console.log('[MongoDB] Disconnected successfully');
  } catch (error) {
    console.error('[MongoDB] Error disconnecting:', error);
    throw error;
  }
}

module.exports = {
  connectDB,
  disconnectDB
};
