import helmet from 'helmet';

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'", 
        "'unsafe-inline'", // React inline scripts (if any)
        "https://maps.googleapis.com" // Google Maps API
      ],
      connectSrc: [
        "'self'", 
        "https://maps.googleapis.com", 
        "https://*.googleapis.com"
      ],
      imgSrc: [
        "'self'", 
        "data:", 
        "blob:",
        "https:", // Allow images from any secure HTTPS web source (Google Places, CSE images, etc.)
        "http:"   // Allow non-secure HTTP sources if fallback images use HTTP
      ],
      styleSrc: [
        "'self'", 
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
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginEmbedderPolicy: false, // Turn off to allow loading maps easily
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }
});
