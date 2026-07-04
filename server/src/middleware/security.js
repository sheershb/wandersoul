import helmet from 'helmet';

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        // Note: 'unsafe-inline' intentionally omitted — React production builds
        // do not require it. If you use nonces, add them here instead.
        "https://maps.googleapis.com"
      ],
      connectSrc: [
        "'self'",
        "https://maps.googleapis.com",
        "https://*.googleapis.com",
        "https://places.googleapis.com"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "blob:",
        // Only HTTPS image sources — no bare http: to avoid mixed content
        "https:"
      ],
      styleSrc: [
        "'self'",
        // 'unsafe-inline' required for Google Fonts injected styles
        "'unsafe-inline'",
        "https://fonts.googleapis.com"
      ],
      fontSrc: [
        "'self'",
        "https://fonts.gstatic.com"
      ],
      frameSrc: [
        "'self'",
        "https://maps.googleapis.com"
      ],
      workerSrc: ["'self'", "blob:"],
      manifestSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginEmbedderPolicy: false, // Disabled to allow Google Maps iframes
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }
});
