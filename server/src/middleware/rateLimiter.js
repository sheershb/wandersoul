import rateLimit from 'express-rate-limit';

/** General API rate limiter: 100 requests/minute per IP */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many requests from this IP, please try again after a minute.'
  }
});

/**
 * Stricter limiter for the streaming /api/chat endpoint.
 * Chat streaming is expensive (Gemini calls + SSE connections),
 * so we cap it at 10 per minute per IP.
 */
export const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many chat requests. Please wait a moment before sending another message.'
  }
});

/**
 * Moderate limiter for the AI discovery endpoint.
 * Each call triggers multiple Gemini + Google Places API requests.
 */
export const discoverLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many discovery requests. Please try again shortly.'
  }
});
