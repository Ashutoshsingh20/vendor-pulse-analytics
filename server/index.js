import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import cron from 'node-cron';
import authRoutes from './routes/auth.js';
import vendorRoutes from './routes/vendors.js';
import contractRoutes from './routes/contracts.js';
import analyticsRoutes from './routes/analytics.js';
import riskRoutes from './routes/risk.js';
import notificationRoutes from './routes/notifications.js';
import { pool } from './db/connection.js';
import { calculateRiskScores } from './services/riskEngine.js';
import { checkContractExpirations } from './services/contractMonitor.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    database: pool ? 'connected' : 'disconnected'
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/risk', riskRoutes);
app.use('/api/notifications', notificationRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal Server Error',
      status: err.status || 500
    }
  });
});

// Scheduled tasks
// Run risk scoring algorithm daily at 2 AM
cron.schedule('0 2 * * *', async () => {
  console.log('Running daily risk score calculations...');
  try {
    await calculateRiskScores();
    console.log('Risk scores updated successfully');
  } catch (error) {
    console.error('Error updating risk scores:', error);
  }
});

// Check contract expirations every 6 hours
cron.schedule('0 */6 * * *', async () => {
  console.log('Checking contract expirations...');
  try {
    await checkContractExpirations();
    console.log('Contract expiration check completed');
  } catch (error) {
    console.error('Error checking contract expirations:', error);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Vendor Pulse Analytics Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Database: ${pool ? 'Connected' : 'Disconnected'}`);
});

export default app;
