import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { securityHeaders } from '../src/middleware/security.js';
import { apiLimiter, chatLimiter, discoverLimiter } from '../src/middleware/rateLimiter.js';

// ============================================================
// errorHandler
// ============================================================

describe('errorHandler middleware', () => {
  let req, res, next;

  beforeEach(() => {
    req = { method: 'GET', url: '/test' };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis()
    };
    next = vi.fn();
  });

  it('responds with the error status code when set', () => {
    const err = { status: 404, message: 'Not Found' };
    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('defaults to status 500 when err.status is missing', () => {
    const err = { message: 'Something went wrong' };
    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it('includes the error message in development (non-production)', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const err = { message: 'Dev error detail', status: 500 };
    errorHandler(err, req, res, next);

    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.message).toBe('Dev error detail');

    process.env.NODE_ENV = originalEnv;
  });

  it('hides the internal message in production for 5xx errors', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const err = { message: 'Secret DB connection string', status: 500 };
    errorHandler(err, req, res, next);

    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.message).toBe('Internal Server Error');
    expect(jsonArg.message).not.toContain('Secret DB connection string');

    process.env.NODE_ENV = originalEnv;
  });

  it('exposes 4xx client error messages in production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const err = { message: 'Invalid input format', status: 400 };
    errorHandler(err, req, res, next);

    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.message).toBe('Invalid input format');

    process.env.NODE_ENV = originalEnv;
  });

  it('includes stack trace in development but not in production', () => {
    const originalEnv = process.env.NODE_ENV;
    const err = { message: 'Error', status: 500, stack: 'Error: Error\n  at foo.js:1' };

    process.env.NODE_ENV = 'development';
    errorHandler(err, req, res, next);
    const devJsonArg = res.json.mock.calls[0][0];
    expect(devJsonArg).toHaveProperty('stack');

    res.json.mockClear();
    process.env.NODE_ENV = 'production';
    errorHandler(err, req, res, next);
    const prodJsonArg = res.json.mock.calls[0][0];
    expect(prodJsonArg).not.toHaveProperty('stack');

    process.env.NODE_ENV = originalEnv;
  });

  it('includes validation errors array in the response', () => {
    const err = {
      status: 400,
      message: 'Validation failed',
      errors: [{ msg: 'Destination is required', path: 'destination' }]
    };
    errorHandler(err, req, res, next);
    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.errors).toEqual(err.errors);
  });

  it('sets errors to null when err.errors is not provided', () => {
    const err = { status: 500, message: 'Server error' };
    errorHandler(err, req, res, next);
    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.errors).toBeNull();
  });

  it('response body always includes status field', () => {
    const err = { status: 422, message: 'Unprocessable Entity' };
    errorHandler(err, req, res, next);
    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg).toHaveProperty('status', 422);
  });
});

// ============================================================
// securityHeaders middleware
// ============================================================

describe('securityHeaders middleware', () => {
  // We test that the middleware is a function (helmet returns a middleware fn)
  it('is a function (valid Express middleware)', () => {
    expect(typeof securityHeaders).toBe('function');
  });

  it('applies headers and calls next()', () => {
    const req = { method: 'GET', url: '/', headers: {} };
    const setHeaders = {};
    const res = {
      setHeader: vi.fn((name, value) => { setHeaders[name.toLowerCase()] = value; }),
      getHeader: vi.fn(() => undefined),
      removeHeader: vi.fn(),
      end: vi.fn(),
      on: vi.fn(),
      once: vi.fn(),
      emit: vi.fn()
    };
    const next = vi.fn();

    securityHeaders(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});

// ============================================================
// rateLimiter middleware exports
// ============================================================

describe('rate limiter exports', () => {
  it('apiLimiter is a function (valid Express middleware)', () => {
    expect(typeof apiLimiter).toBe('function');
  });

  it('chatLimiter is a function (valid Express middleware)', () => {
    expect(typeof chatLimiter).toBe('function');
  });

  it('discoverLimiter is a function (valid Express middleware)', () => {
    expect(typeof discoverLimiter).toBe('function');
  });

  it('chatLimiter is a different instance from apiLimiter', () => {
    expect(chatLimiter).not.toBe(apiLimiter);
  });

  it('discoverLimiter is a different instance from apiLimiter', () => {
    expect(discoverLimiter).not.toBe(apiLimiter);
  });
});
