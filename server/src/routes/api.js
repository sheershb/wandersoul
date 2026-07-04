import express from 'express';
import { body, query, param, validationResult } from 'express-validator';
import { geminiService } from '../services/gemini.service.js';
import { placesService } from '../services/places.service.js';
import { searchService } from '../services/search.service.js';
import { chatLimiter, discoverLimiter } from '../middleware/rateLimiter.js';

export const apiRouter = express.Router();

// ============================================================
// Shared Validation Helpers
// ============================================================

/** Run express-validator and short-circuit with 400 if any errors */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ status: 400, message: 'Validation failed', errors: errors.array() });
  }
  next();
};

/** Shared destination validator (used by multiple routes) */
const destinationRule = () =>
  body('destination')
    .isString()
    .trim()
    .notEmpty().withMessage('Destination is required')
    .isLength({ max: 200 }).withMessage('Destination must be 200 characters or fewer');

// ============================================================
// Internal Route Helpers
// ============================================================

// Simple token-based string similarity helper
function getNameSimilarity(name1, name2) {
  const clean = (s) => (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  const tokens1 = clean(name1);
  const tokens2 = clean(name2);
  if (tokens1.length === 0 || tokens2.length === 0) return 0;

  const intersection = tokens1.filter(t => tokens2.includes(t));
  return intersection.length / Math.max(tokens1.length, tokens2.length);
}

// Curated list of high-quality, distinct travel & cultural images from Unsplash to prevent image duplication
const CULT_FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80&w=800", // Vintage travel journal
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&q=80&w=800", // Travel desert landscape
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=800", // Ocean beach shore
  "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&q=80&w=800", // Santorini Greece
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&q=80&w=800", // Lake boat ride
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&q=80&w=800", // Alpine lakes
  "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&q=80&w=800", // European street
  "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&q=80&w=800", // Positano houses
  "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&q=80&w=800", // East Asian pagoda
  "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&q=80&w=800", // Historic architecture
  "https://images.unsplash.com/photo-1518391846015-55a9cc003b25?auto=format&fit=crop&q=80&w=800", // Tokyo street alley
  "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&q=80&w=800", // Taj Mahal
  "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&q=80&w=800", // Snowy mountains
  "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&q=80&w=800"  // Outdoor traveler
];

// Returns a deterministic fallback image based on a hash of the place name
function getDeterministicFallbackImage(placeName) {
  let hash = 0;
  const name = placeName || '';
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % CULT_FALLBACK_IMAGES.length;
  return CULT_FALLBACK_IMAGES[index];
}

// List of types that represent non-landmark noise
const NOISE_TYPES = new Set([
  'lodging', 'hotel', 'motel', 'transit_station', 'subway_station',
  'bus_station', 'airport', 'political', 'locality', 'postal_code',
  'administrative_area_level_1', 'administrative_area_level_2',
  'intersection', 'route', 'street_address'
]);

// Helper to filter out noise places
function isNoisePlace(p) {
  const types = p.types || [];
  // If it's a political boundary or transit node, exclude
  if (types.some(t => NOISE_TYPES.has(t))) {
    return true;
  }
  // Exclude if it's just a general business establishment without any cultural tags
  const culturalTypes = new Set([
    'museum', 'tourist_attraction', 'historical_landmark', 'church',
    'hindu_temple', 'mosque', 'buddhist_temple', 'synagogue',
    'art_gallery', 'cultural_center', 'market', 'restaurant',
    'place_of_worship', 'park', 'landmark', 'monument'
  ]);

  if (types.length > 0 && !types.some(t => culturalTypes.has(t))) {
    return true;
  }
  return false;
}

// Helper to calculate confidence-weighted prominence scores
function getConfidenceScore(p) {
  const types = new Set(p.types || []);
  let boost = 0;

  // Layer 1: High-Confidence Cultural matches (+12 boost)
  const highConfidenceTypes = [
    'museum', 'historical_landmark', 'tourist_attraction', 'church',
    'hindu_temple', 'mosque', 'buddhist_temple', 'synagogue',
    'art_gallery', 'cultural_center', 'place_of_worship', 'monument'
  ];
  if (highConfidenceTypes.some(t => types.has(t))) {
    boost += 12;
  }

  // Layer 2: Mid-Confidence match (parks, local bazaars/markets) (+6 boost)
  const midConfidenceTypes = ['market', 'park', 'garden', 'library', 'amusement_park'];
  if (midConfidenceTypes.some(t => types.has(t))) {
    boost += 6;
  }

  // Base prominence score: rating * log10(ratingCount + 1)
  const rating = p.rating || 4.0;
  const ratingCount = p.ratingCount || 0;
  const prominence = rating * Math.log10(ratingCount + 1);

  return prominence + boost;
}

// ============================================================
// Routes
// ============================================================

/**
 * @route POST /api/discover
 * @desc Get destination cultural summary, attractions, hidden gems, and coordinate location
 */
apiRouter.post(
  '/discover',
  discoverLimiter,
  [
    destinationRule()
  ],
  validate,
  async (req, res, next) => {
    try {
      const { destination } = req.body;

      console.log(`[API]: Discovering destination: ${destination}`);

      // 1. Resolve coordinates
      const coordinates = await placesService.geocode(destination);

      // 2. Fetch AI-generated overview and attractions
      const discovery = await geminiService.discoverDestination(destination);

      // 3. Gather candidates from Google Places (Nearby + Text Search)
      const [nearbyPlaces, searchedPlaces] = await Promise.all([
        placesService.getNearbyCulturalPlaces(coordinates.lat, coordinates.lng),
        placesService.searchPlaces(`top cultural attractions landmarks in ${destination}`, 15)
      ]);

      // Merge and deduplicate candidates
      const candidateMap = new Map();
      const addCandidates = (list) => {
        for (const p of (list || [])) {
          if (!p.id) continue;
          if (!candidateMap.has(p.id)) {
            candidateMap.set(p.id, p);
          } else {
            // Merge photos and properties if one list has more details
            const existing = candidateMap.get(p.id);
            if ((p.photos?.length || 0) > (existing.photos?.length || 0)) {
              existing.photos = p.photos;
            }
            if (!existing.summary && p.summary) {
              existing.summary = p.summary;
            }
            if (p.rating && !existing.rating) {
              existing.rating = p.rating;
              existing.ratingCount = p.ratingCount;
            }
          }
        }
      };
      // Add specific searched places first to preserve Google's native relevance ordering
      addCandidates(searchedPlaces);
      addCandidates(nearbyPlaces);

      const allGooglePlaces = Array.from(candidateMap.values());
      const mergedIds = new Set(); // Track places merged into AI categories

      const isMockDiscovery = !discovery.source ||
                              discovery.source.includes('No API Key') ||
                              discovery.source.includes('Simulator') ||
                              (discovery.attractions && discovery.attractions[0]?.name === "Grand Historic Temple Complex");

      if (isMockDiscovery && destination.toLowerCase() !== 'kyoto') {
        // Build a dynamic discovery guide using real Google Places candidates
        const culturalPlaces = allGooglePlaces.filter(p => !isNoisePlace(p));

        const mockAttractions = culturalPlaces.slice(0, 5).map(p => ({
          name: p.name,
          type: p.types?.[0] || 'Historical Landmark',
          description: `A historic cultural landmark in ${destination} offering rich architectural heritage and local significance.`,
          highlight: `Highly rated local monument with an average rating of ${p.rating || 4.5}/5.`,
          recommendedTime: '1-2 hours',
          address: p.address,
          location: p.location,
          rating: p.rating,
          ratingCount: p.ratingCount,
          imageUrl: p.photos && p.photos.length > 0 ? placesService.getPhotoUrl(p.photos[0]) : getDeterministicFallbackImage(p.name)
        }));

        const mockGems = culturalPlaces.slice(5, 8).map(p => ({
          name: p.name,
          description: `An authentic, off-the-beaten-path experience in ${destination} popular among visitors.`,
          howToExperience: `Visit during quiet hours to experience the authentic atmosphere.`,
          address: p.address,
          location: p.location,
          rating: p.rating,
          ratingCount: p.ratingCount,
          imageUrl: p.photos && p.photos.length > 0 ? placesService.getPhotoUrl(p.photos[0]) : getDeterministicFallbackImage(p.name)
        }));

        discovery.summary = `Explore the historical and cultural landmarks of ${destination}, featuring prominent heritage sites, local parks, and architectural marvels.`;
        discovery.cultureTips = [
          `Respect local customs and dress appropriately when visiting historic places.`,
          `Check photography regulations at monuments before taking pictures.`,
          `Explore early in the morning to beat the crowds at popular heritage spots.`
        ];
        discovery.attractions = mockAttractions;
        discovery.hiddenGems = mockGems;

        // Mark the promoted ids as merged so they don't appear in realPlaces again
        mockAttractions.concat(mockGems).forEach(item => {
          const match = allGooglePlaces.find(gp => gp.name === item.name);
          if (match) mergedIds.add(match.id);
        });
      }

      // Helper to enrich AI suggestions (attractions / gems)
      const enrichSuggestion = async (item) => {
        let matchedPlace = null;

        // Step A: Find best match in our gathered Google Places pool
        let bestSim = 0;
        for (const gp of allGooglePlaces) {
          const sim = getNameSimilarity(item.name, gp.name);
          if (sim >= 0.5 && sim > bestSim) {
            bestSim = sim;
            matchedPlace = gp;
          }
        }

        // Step B: If no match in pool, perform targeted searchText lookup
        if (!matchedPlace) {
          matchedPlace = await placesService.findPlaceByName(item.name, destination);
          if (matchedPlace) {
            // Keep it in our local cache list for potential other uses
            allGooglePlaces.push({
              id: matchedPlace.id,
              name: matchedPlace.name,
              address: matchedPlace.address,
              location: matchedPlace.location,
              rating: null,
              ratingCount: 0,
              photos: matchedPlace.photos
            });
          }
        }

        let location = item.location || null;
        let imageUrl = item.imageUrl || null;
        let rating = null;
        let ratingCount = 0;
        let address = item.address || '';
        let placeId = null;

        if (matchedPlace) {
          placeId = matchedPlace.id;
          mergedIds.add(matchedPlace.id);
          location = matchedPlace.location;
          rating = matchedPlace.rating;
          ratingCount = matchedPlace.ratingCount;
          address = matchedPlace.address;
          if (matchedPlace.photos && matchedPlace.photos.length > 0) {
            imageUrl = placesService.getPhotoUrl(matchedPlace.photos[0]);
          }
        }

        // Step C: Fallback to CSE image search if no photo reference
        if (!imageUrl) {
          imageUrl = await searchService.searchImage(`${item.name} ${destination}`);
        }

        // Step D: Deterministic Unsplash fallback to avoid repeated default images
        if (!imageUrl) {
          imageUrl = getDeterministicFallbackImage(item.name);
        }

        return {
          ...item,
          id: placeId || `ai_${item.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
          location,
          imageUrl,
          rating,
          ratingCount,
          address
        };
      };

      // Enrich attractions and gems
      let enrichedAttractions = [];
      if (discovery.attractions && Array.isArray(discovery.attractions)) {
        enrichedAttractions = await Promise.all(discovery.attractions.map(enrichSuggestion));
      }

      let enrichedGems = [];
      if (discovery.hiddenGems && Array.isArray(discovery.hiddenGems)) {
        enrichedGems = await Promise.all(discovery.hiddenGems.map(enrichSuggestion));
      }

      // 4. Format remaining real places (filter out noise categories, preserving native Google ordering)
      const remainingPlaces = allGooglePlaces.filter(gp => !mergedIds.has(gp.id) && !isNoisePlace(gp));

      const formattedRealPlaces = remainingPlaces.map(p => {
        let imageUrl = null;
        if (p.photos && p.photos.length > 0) {
          imageUrl = placesService.getPhotoUrl(p.photos[0]);
        }

        // Deterministic fallback image
        if (!imageUrl) {
          imageUrl = getDeterministicFallbackImage(p.name);
        }

        return {
          id: p.id,
          name: p.name,
          address: p.address,
          location: p.location,
          rating: p.rating,
          ratingCount: p.ratingCount,
          imageUrl: imageUrl,
          types: p.types
        };
      });

      // Slice the top 10 from the naturally ordered list (no custom sorting)
      const rankedRealPlaces = formattedRealPlaces.slice(0, 10);

      res.json({
        status: 200,
        destination,
        coordinates,
        summary: discovery.summary,
        cultureTips: discovery.cultureTips || [],
        attractions: enrichedAttractions,
        hiddenGems: enrichedGems,
        realPlaces: rankedRealPlaces,
        citations: discovery.citations || [],
        source: discovery.source || 'AI Discovery Platform'
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/story
 * @desc Generate an immersive cultural storytelling narrative
 */
apiRouter.post(
  '/story',
  [
    destinationRule(),
    body('place')
      .isString().trim().notEmpty().withMessage('Place name is required')
      .isLength({ max: 300 }).withMessage('Place name must be 300 characters or fewer'),
    body('theme')
      .optional()
      .isIn(['historical', 'mythological', 'culinary', 'artistic'])
      .withMessage('Invalid theme')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { destination, place, theme } = req.body;
      console.log(`[API]: Generating story for ${place} (${theme})`);
      const storyData = await geminiService.generateStory(destination, place, theme);
      res.json({ status: 200, ...storyData });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/experiences
 * @desc Fetch travelers experiences from Reddit/Airbnb using grounding
 */
apiRouter.post(
  '/experiences',
  [destinationRule()],
  validate,
  async (req, res, next) => {
    try {
      const { destination } = req.body;
      console.log(`[API]: Fetching grounded experiences for ${destination}`);
      const experiences = await geminiService.getExperiences(destination);
      res.json({ status: 200, destination, experiences });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/events
 * @desc Fetch cultural events & festivals
 */
apiRouter.post(
  '/events',
  [destinationRule()],
  validate,
  async (req, res, next) => {
    try {
      const { destination } = req.body;
      console.log(`[API]: Fetching events for ${destination}`);
      const events = await geminiService.suggestEvents(destination);
      res.json({ status: 200, destination, events });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/search
 * @desc Direct web results from Google Custom Search
 */
apiRouter.get(
  '/search',
  [
    query('q')
      .isString().trim().notEmpty().withMessage('Search query is required')
      .isLength({ max: 300 }).withMessage('Search query must be 300 characters or fewer')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { q } = req.query;
      console.log(`[API]: Executing web search for: ${q}`);
      const results = await searchService.webSearch(q);
      res.json({ status: 200, results });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/places/nearby
 * @desc Search nearby cultural places directly
 */
apiRouter.get(
  '/places/nearby',
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude must be a float between -90 and 90'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude must be a float between -180 and 180'),
    query('radius').optional().isInt({ min: 100, max: 50000 }).withMessage('Radius must be an integer between 100 and 50000')
  ],
  validate,
  async (req, res, next) => {
    try {
      const lat = parseFloat(req.query.lat);
      const lng = parseFloat(req.query.lng);
      const radius = req.query.radius ? parseInt(req.query.radius, 10) : 5000;

      const places = await placesService.getNearbyCulturalPlaces(lat, lng, radius);
      res.json({ status: 200, places });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/places/:id
 * @desc Fetch details for a specific place
 *
 * Place IDs from the Google Places API (New) are alphanumeric with underscores.
 * We validate the format to prevent path traversal or injection attempts.
 */
apiRouter.get(
  '/places/:id',
  [
    param('id')
      .isString()
      .matches(/^[a-zA-Z0-9_\-:]+$/)
      .withMessage('Invalid place ID format')
      .isLength({ max: 255 })
      .withMessage('Place ID too long')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const details = await placesService.getPlaceDetails(id);
      res.json({ status: 200, details });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/config
 * @desc Get client-safe configuration variables
 *
 * NOTE: The Google Maps JS API key is intentionally returned here so the
 * client-side map can initialize. This key should be restricted in the
 * Google Cloud Console to your production domain via HTTP referrer restrictions.
 * Never expose server-side-only keys (Gemini, CSE) through this endpoint.
 */
apiRouter.get('/config', (req, res) => {
  res.json({
    status: 200,
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || ''
  });
});

/**
 * @route POST /api/chat
 * @desc SSE Chat endpoint with AI Guide
 */
apiRouter.post(
  '/chat',
  chatLimiter,
  [
    body('messages')
      .isArray({ min: 1, max: 50 })
      .withMessage('Messages must be an array of 1–50 conversation steps'),
    body('messages.*.role')
      .isIn(['user', 'assistant'])
      .withMessage('Role must be user or assistant'),
    body('messages.*.content')
      .isString()
      .trim()
      .notEmpty().withMessage('Message content must be a non-empty string')
      .isLength({ max: 4000 }).withMessage('Message content must be 4000 characters or fewer'),
    body('destination')
      .isString().trim().notEmpty().withMessage('Destination is required')
      .isLength({ max: 200 }).withMessage('Destination must be 200 characters or fewer')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { messages, destination } = req.body;
      console.log(`[API]: Streaming chat response for guide in ${destination}`);
      await geminiService.chatWithGuideStream(messages, destination, res);
    } catch (error) {
      next(error);
    }
  }
);
