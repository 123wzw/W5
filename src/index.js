require('dotenv').config();

const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/database');
const { initInfluxDB, closeInfluxDB } = require('./config/influxdb');
const { initMqttClient, disconnectMqttClient } = require('./services/mqttService');
const { flushHistory } = require('./services/historyService');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    console.log('========================================');
    console.log('  Device Shadow Service Starting...');
    console.log('========================================\n');
    
    await connectDB();
    
    initInfluxDB();
    
    initMqttClient();
    
    const app = createApp();
    
    const server = app.listen(PORT, () => {
      console.log(`\n[Express] HTTP Server running on port ${PORT}`);
      console.log(`[Express] Health check: http://localhost:${PORT}/health`);
      console.log(`[Express] API base:     http://localhost:${PORT}/api`);
      console.log('\n========================================\n');
    });
    
    process.on('SIGTERM', async () => {
      console.log('\n[SIGTERM] Received shutdown signal...');
      await gracefulShutdown(server);
    });
    
    process.on('SIGINT', async () => {
      console.log('\n[SIGINT] Received shutdown signal...');
      await gracefulShutdown(server);
    });
    
    process.on('uncaughtException', (error) => {
      console.error('[Uncaught Exception]', error);
    });
    
    process.on('unhandledRejection', (reason, promise) => {
      console.error('[Unhandled Rejection]', reason);
    });
    
  } catch (error) {
    console.error('[Startup] Failed to start server:', error);
    process.exit(1);
  }
}

async function gracefulShutdown(server) {
  console.log('[Shutdown] Initiating graceful shutdown...');
  
  try {
    server.close(() => {
      console.log('[Shutdown] HTTP server closed');
    });
    
    disconnectMqttClient();
    
    await flushHistory();
    
    await closeInfluxDB();
    
    await disconnectDB();
    
    console.log('[Shutdown] Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    console.error('[Shutdown] Error during shutdown:', error);
    process.exit(1);
  }
}

startServer();
