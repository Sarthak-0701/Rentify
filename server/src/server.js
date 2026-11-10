import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { redis } from './config/redis.js';
import { errorHandler } from './middleware/errorHandler.js';

import propertyRoutes from './routes/propertyRoutes.js';
import receiptRoutes from './routes/receiptRoutes.js';
import tenancyRoutes from './routes/tenancyRoutes.js'; 
import roomRoutes from './routes/roomRoutes.js'; 
import paymentRoutes from './routes/paymentRoutes.js'; 

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Trust proxy for reverse proxies (Render / Cloudflare)
app.set('trust proxy', 1);

// 2. Security Headers
app.use(helmet());

// 3. Multi-origin CORS (Supports localhost and production Vercel simultaneously)
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, '')); // trim whitespace and trailing slashes

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests, mobile apps, or Razorpay webhooks (where origin is undefined)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked access from origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-razorpay-signature'],
  })
);

// 4. Body parsers with rawBody retention for webhook HMAC signature checks
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

// 5. HTTP Logging (minimal dev logs in development, combined in production)
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// 6. Health & Service check
app.get('/health', async (req, res) => {
  let redisStatus = 'disabled';
  if (redis) {
    try {
      const ping = await redis.ping();
      redisStatus = ping === 'PONG' ? 'healthy' : ping;
    } catch (err) {
      redisStatus = 'unreachable';
    }
  }

  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      api: 'running',
      redis: redisStatus,
    },
  });
});

// 7. API Routes
app.use('/api/properties', propertyRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/tenancies', tenancyRoutes);
app.use('/api/payments', paymentRoutes);

// 8. Global Error Handler
app.use(errorHandler);

// 9. Server Initialization
const server = app.listen(PORT, () => {
  console.log(`🚀 Rentify Backend running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});

// 10. Graceful Shutdown on Render deployments
const handleShutdown = async (signal) => {
  console.log(`\n${signal} received. Closing HTTP server & connections...`);
  server.close(async () => {
    if (redis) {
      try {
        await redis.quit();
        console.log('Redis connection closed.');
      } catch (err) {
        console.error('Error disconnecting Redis:', err);
      }
    }
    console.log('Server shut down cleanly.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

export default app;