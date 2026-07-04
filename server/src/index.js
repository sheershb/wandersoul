import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import { securityHeaders } from './middleware/security.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

export const app = express();
const PORT = process.env.PORT || 8080;

// Trust Cloud Run's load balancer proxy (required for rate limiting by real client IP)
app.set('trust proxy', 1);

// Apply security headers first
app.use(securityHeaders);

// Setup CORS
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:5173', 'http://localhost:8080'];

// Dynamic CORS configuration to allow same-origin requests in production
const corsOptionsDelegate = (req, callback) => {
  const origin = req.header('Origin');
  let allowed = false;

  if (!origin) {
    // Same-origin or server-to-server requests (no Origin header)
    allowed = true;
  } else {
    const host = req.header('host');
    const proto = req.header('x-forwarded-proto') || req.protocol;
    const sameOrigin = origin === `${proto}://${host}`;

    if (sameOrigin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      allowed = true;
    }
  }

  callback(null, { origin: allowed, credentials: true });
};

app.use(cors(corsOptionsDelegate));

// Body parsers with a size limit to prevent DoS via huge request bodies
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));

// Health check endpoint (no rate limiting needed)
app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Register API routes with the general rate limiter
// Individual expensive endpoints (/discover, /chat) have their own tighter limiters inside the router
app.use('/api', apiLimiter, apiRouter);

// Serve Static Assets in Production
const publicPath = path.join(__dirname, '../public');
app.use(express.static(publicPath));

// SPA routing: serve index.html for all non-API, non-asset paths
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(publicPath, 'index.html'), (err) => {
    if (err) {
      // index.html missing means we're in dev mode; Vite serves the frontend instead
      res.status(404).send('Not Found (Frontend build is missing. In development, use the Vite dev server).');
    }
  });
});

// Global error handler (must be last middleware)
app.use(errorHandler);

// Start server only when run directly, not when imported by tests
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`[WanderSoul Server]: Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}
