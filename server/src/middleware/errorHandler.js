export const errorHandler = (err, req, res, next) => {
  console.error('[Error Handler]:', err.stack || err.message || err);

  const status = err.status || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  // In production, hide internal error details for server-side errors (5xx)
  // to prevent accidental information disclosure.
  // Client errors (4xx) intentionally surface their message for API feedback.
  const message = (isProduction && status >= 500)
    ? 'Internal Server Error'
    : (err.message || 'Internal Server Error');

  res.status(status).json({
    status,
    message,
    errors: err.errors || null,
    ...(!isProduction && { stack: err.stack })
  });
};
