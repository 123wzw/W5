const express = require('express');
const cors = require('cors');
const shadowRoutes = require('./routes/shadowRoutes');
const historyRoutes = require('./routes/historyRoutes');

function createApp() {
  const app = express();
  
  app.use(cors());
  
  app.use(express.json({ limit: '10mb' }));
  
  app.use(express.urlencoded({ extended: true }));
  
  app.get('/health', (req, res) => {
    res.json({
      success: true,
      message: 'Device Shadow Service is running',
      timestamp: new Date().toISOString()
    });
  });
  
  app.use('/api', shadowRoutes);
  app.use('/api', historyRoutes);
  
  app.use((req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Cannot ${req.method} ${req.url}`
    });
  });
  
  app.use((err, req, res, next) => {
    console.error('[Express] Error:', err);
    res.status(500).json({
      error: 'Internal Server Error',
      message: err.message
    });
  });
  
  return app;
}

module.exports = createApp;
