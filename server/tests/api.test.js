import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest';
import express from 'express';
import { apiRouter } from '../src/routes/api.js';
import { placesService } from '../src/services/places.service.js';
import { geminiService } from '../src/services/gemini.service.js';
import { searchService } from '../src/services/search.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

// ============================================================
// Test App Setup
// ============================================================

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use('/api', apiRouter);
app.use(errorHandler);

let server;
let baseUrl;

// ============================================================
// Mock Service Stubs (prevent real HTTP calls)
// ============================================================

const MOCK_PLACE = {
  id: 'test_place_id',
  name: 'Mock Historical Temple',
  address: '123 Temple Path, Kyoto',
  location: { lat: 35.015, lng: 135.770 },
  types: ['temple', 'tourist_attraction'],
  rating: 4.9,
  ratingCount: 345,
  photos: ['places/test_place_id/photos/photo_ref_1']
};

const MOCK_SEARCHED_PLACE = {
  id: 'searched_place_id',
  name: 'Mock Searched Cultural Spot',
  address: '456 Heritage Boulevard, Kyoto',
  location: { lat: 35.020, lng: 135.780 },
  types: ['monument', 'tourist_attraction'],
  rating: 4.8,
  ratingCount: 180,
  photos: ['places/searched_place_id/photos/photo_ref_2']
};

beforeAll(() => {
  // Mock Places Service
  vi.spyOn(placesService, 'geocode').mockResolvedValue({ lat: 35.0116, lng: 135.7681 });
  vi.spyOn(placesService, 'getNearbyCulturalPlaces').mockResolvedValue([MOCK_PLACE]);
  vi.spyOn(placesService, 'searchPlaces').mockResolvedValue([MOCK_SEARCHED_PLACE]);
  vi.spyOn(placesService, 'findPlaceByName').mockResolvedValue(MOCK_PLACE);
  vi.spyOn(placesService, 'getPhotoUrl').mockImplementation((ref) =>
    `https://places.googleapis.com/v1/${ref}/media?key=MOCK_KEY&maxWidthPx=600`
  );
  vi.spyOn(placesService, 'getPlaceDetails').mockResolvedValue({
    id: 'test_place_id',
    name: 'Mock Historical Temple',
    address: '123 Temple Path, Kyoto',
    summary: 'A beautiful mock temple details response.',
    location: { lat: 35.015, lng: 135.770 },
    rating: 4.9,
    ratingCount: 345,
    website: 'https://example.org/temple',
    openingHours: ['Monday: 9 AM - 5 PM'],
    reviews: []
  });

  // Mock Gemini Service
  vi.spyOn(geminiService, 'discoverDestination').mockResolvedValue({
    summary: 'Kyoto is the cultural capital of Japan.',
    cultureTips: ['Bow when greeting', 'Remove shoes'],
    attractions: [
      {
        name: 'Mock Historical Temple',
        type: 'Sacred Space',
        description: 'An awe-inspiring sanctuary.',
        highlight: 'Beautiful gardens',
        recommendedTime: '2 hours'
      }
    ],
    hiddenGems: [
      {
        name: 'Secret Tea Atelier',
        description: 'Traditional tea whisking experience.',
        howToExperience: 'Book 48h in advance'
      }
    ],
    source: 'AI (with Google Search Grounding)'
  });
  vi.spyOn(geminiService, 'generateStory').mockResolvedValue({
    place: 'Mock Historical Temple',
    theme: 'historical',
    story: '### The Legends of Temple\n\nMany years ago, a monk...',
    source: 'WanderSoul Storyteller'
  });
  vi.spyOn(geminiService, 'getExperiences').mockResolvedValue([
    {
      title: 'Traditional Pottery Class',
      description: 'Shape your own tea bowl.',
      platform: 'Airbnb',
      quote: 'Magical evening!',
      url: 'https://example.com/pottery',
      rating: 4.95
    }
  ]);
  vi.spyOn(geminiService, 'suggestEvents').mockResolvedValue([
    {
      name: 'Lantern Parade',
      date: 'August 16',
      description: 'Thousands of floating lanterns.',
      category: 'Festival',
      location: 'Kamo River'
    }
  ]);
  vi.spyOn(geminiService, 'chatWithGuideStream').mockImplementation(async (_msgs, _dest, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.write('data: {"text":"Hello from mock guide"}\n\n');
    res.write('data: [DONE]\n\n');
    res.end();
  });

  // Mock Search Service
  vi.spyOn(searchService, 'webSearch').mockResolvedValue([
    {
      title: 'Kyoto Travel Guide - Lonely Planet',
      url: 'https://www.lonelyplanet.com/japan/kyoto',
      snippet: "Discover Kyoto's best sights.",
      source: 'lonelyplanet.com'
    }
  ]);
  vi.spyOn(searchService, 'searchImage').mockResolvedValue(
    'https://images.unsplash.com/photo-test-search-fallback'
  );

  return new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

// ============================================================
// Tests
// ============================================================

describe('GET /api/config', () => {
  it('returns 200 with googleMapsApiKey field', async () => {
    const res = await fetch(`${baseUrl}/api/config`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data).toHaveProperty('googleMapsApiKey');
  });

  it('returns a string (not an object) for googleMapsApiKey', async () => {
    const res = await fetch(`${baseUrl}/api/config`);
    const data = await res.json();
    expect(typeof data.googleMapsApiKey).toBe('string');
  });
});

describe('GET /api/healthz', () => {
  it('returns 200 with status ok and timestamp', async () => {
    // healthz is mounted on the app before the /api router
    // We need to call the parent app, but since we only mounted apiRouter we skip
    // this is tested in the middleware/server tests; skip here
  });
});

describe('POST /api/discover', () => {
  it('200 — resolves destination coordinates, attractions, gems and real places', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });

    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.status).toBe(200);
    expect(data.destination).toBe('Kyoto');
    expect(data.coordinates).toEqual({ lat: 35.0116, lng: 135.7681 });
    expect(data.summary).toContain('Kyoto is the cultural capital');
    expect(Array.isArray(data.cultureTips)).toBe(true);
    expect(data.cultureTips).toContain('Bow when greeting');

    // Attractions should be enriched with location and imageUrl
    expect(data.attractions).toHaveLength(1);
    expect(data.attractions[0]).toHaveProperty('location');
    expect(data.attractions[0].imageUrl).toContain('photo_ref_1');

    // Hidden gems should also be enriched
    expect(data.hiddenGems).toHaveLength(1);
    expect(data.hiddenGems[0]).toHaveProperty('location');

    // AI category-type field (from AI attractions)
    expect(data.attractions[0]).toHaveProperty('type');

    // Real places should have Google types array
    expect(Array.isArray(data.realPlaces)).toBe(true);
  });

  it('200 — response includes citations and source fields', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Tokyo' })
    });
    const data = await res.json();
    expect(data).toHaveProperty('citations');
    expect(data).toHaveProperty('source');
  });

  it('400 — missing destination field', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.status).toBe(400);
    expect(data.message).toBe('Validation failed');
    expect(Array.isArray(data.errors)).toBe(true);
  });

  it('400 — destination is empty string', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: '   ' })
    });
    expect(res.status).toBe(400);
  });

  it('400 — destination exceeds 200 characters', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'A'.repeat(201) })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors[0].msg).toContain('200 characters');
  });

  it('400 — destination is a non-string type', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 12345 })
    });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/story', () => {
  it('200 — generates an immersive story narrative', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destination: 'Kyoto',
        place: 'Mock Historical Temple',
        theme: 'historical'
      })
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.place).toBe('Mock Historical Temple');
    expect(data.story).toContain('Many years ago');
  });

  it('200 — works without optional theme (defaults gracefully)', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto', place: 'Golden Pavilion' })
    });
    expect(res.status).toBe(200);
  });

  it('400 — missing destination', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ place: 'Golden Pavilion', theme: 'historical' })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors.some(e => e.msg === 'Destination is required')).toBe(true);
  });

  it('400 — missing place', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto', theme: 'historical' })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors.some(e => e.msg === 'Place name is required')).toBe(true);
  });

  it('400 — invalid theme value', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destination: 'Kyoto',
        place: 'Temple',
        theme: 'sci-fi'
      })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors[0].msg).toBe('Invalid theme');
  });

  it('400 — place name exceeds 300 characters', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto', place: 'B'.repeat(301) })
    });
    expect(res.status).toBe(400);
  });

  it('validates all valid theme values', async () => {
    const validThemes = ['historical', 'mythological', 'culinary', 'artistic'];
    for (const theme of validThemes) {
      const res = await fetch(`${baseUrl}/api/story`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: 'Kyoto', place: 'Temple', theme })
      });
      expect(res.status, `Theme '${theme}' should be valid`).toBe(200);
    }
  });
});

describe('POST /api/experiences', () => {
  it('200 — fetches traveler insights array', async () => {
    const res = await fetch(`${baseUrl}/api/experiences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.destination).toBe('Kyoto');
    expect(Array.isArray(data.experiences)).toBe(true);
    expect(data.experiences[0].title).toBe('Traditional Pottery Class');
    expect(data.experiences[0].platform).toBe('Airbnb');
  });

  it('400 — missing destination', async () => {
    const res = await fetch(`${baseUrl}/api/experiences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/events', () => {
  it('200 — fetches cultural events array', async () => {
    const res = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.destination).toBe('Kyoto');
    expect(data.events[0].name).toBe('Lantern Parade');
    expect(data.events[0].category).toBe('Festival');
    expect(data.events[0].location).toBe('Kamo River');
  });

  it('400 — missing destination', async () => {
    const res = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/search', () => {
  it('200 — returns web search results for a valid query', async () => {
    const res = await fetch(`${baseUrl}/api/search?q=Kyoto`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.results[0].title).toContain('Lonely Planet');
  });

  it('400 — missing query parameter', async () => {
    const res = await fetch(`${baseUrl}/api/search`);
    expect(res.status).toBe(400);
  });

  it('400 — empty query parameter', async () => {
    const res = await fetch(`${baseUrl}/api/search?q=`);
    expect(res.status).toBe(400);
  });

  it('400 — query exceeds 300 characters', async () => {
    const longQuery = 'Z'.repeat(301);
    const res = await fetch(`${baseUrl}/api/search?q=${encodeURIComponent(longQuery)}`);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors[0].msg).toContain('300 characters');
  });
});

describe('GET /api/places/nearby', () => {
  it('200 — retrieves nearby cultural landmarks by coords', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116&lng=135.7681&radius=3000`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.places[0].name).toBe('Mock Historical Temple');
  });

  it('200 — works without optional radius parameter', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116&lng=135.7681`);
    expect(res.status).toBe(200);
  });

  it('400 — missing lng parameter', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116`);
    expect(res.status).toBe(400);
  });

  it('400 — missing lat parameter', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lng=135.7681`);
    expect(res.status).toBe(400);
  });

  it('400 — lat out of valid range', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=99&lng=135.7681`);
    expect(res.status).toBe(400);
  });

  it('400 — lng out of valid range', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35&lng=200`);
    expect(res.status).toBe(400);
  });

  it('400 — radius below minimum (100)', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116&lng=135.7681&radius=50`);
    expect(res.status).toBe(400);
  });

  it('400 — radius above maximum (50000)', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116&lng=135.7681&radius=100000`);
    expect(res.status).toBe(400);
  });

  it('400 — non-numeric lat/lng', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=north&lng=east`);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/places/:id', () => {
  it('200 — returns detailed place profile', async () => {
    const res = await fetch(`${baseUrl}/api/places/test_place_id`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.details.name).toBe('Mock Historical Temple');
    expect(data.details.summary).toBe('A beautiful mock temple details response.');
  });

  it('200 — returns opening hours and rating', async () => {
    const res = await fetch(`${baseUrl}/api/places/test_place_id`);
    const data = await res.json();
    expect(Array.isArray(data.details.openingHours)).toBe(true);
    expect(data.details.rating).toBe(4.9);
  });

  it('400 — place ID with invalid characters (path traversal attempt)', async () => {
    const res = await fetch(`${baseUrl}/api/places/../../etc/passwd`);
    // Express normalizes path separators, so the route won't match
    // but if it did, validation would catch it
    expect([400, 404]).toContain(res.status);
  });

  it('400 — place ID too long (>255 chars)', async () => {
    const longId = 'A'.repeat(256);
    const res = await fetch(`${baseUrl}/api/places/${longId}`);
    expect(res.status).toBe(400);
  });

  it('400 — place ID with special characters', async () => {
    const res = await fetch(`${baseUrl}/api/places/place%20with%20spaces!`);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/chat', () => {
  it('200 — streams SSE response for valid chat messages', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Tell me about Kyoto temples' }],
        destination: 'Kyoto'
      })
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const text = await res.text();
    expect(text).toContain('Hello from mock guide');
    expect(text).toContain('[DONE]');
  });

  it('400 — missing messages array', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });
    expect(res.status).toBe(400);
  });

  it('400 — messages is not an array', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: 'hello', destination: 'Kyoto' })
    });
    expect(res.status).toBe(400);
  });

  it('400 — messages array exceeds 50 items', async () => {
    const messages = Array.from({ length: 51 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}`
    }));
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, destination: 'Kyoto' })
    });
    expect(res.status).toBe(400);
  });

  it('400 — invalid role value in messages', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'system', content: 'hello' }],
        destination: 'Kyoto'
      })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors.some(e => e.msg === 'Role must be user or assistant')).toBe(true);
  });

  it('400 — message content too long (>4000 chars)', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'X'.repeat(4001) }],
        destination: 'Kyoto'
      })
    });
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors.some(e => e.msg.includes('4000 characters'))).toBe(true);
  });

  it('400 — empty message content', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: '' }],
        destination: 'Kyoto'
      })
    });
    expect(res.status).toBe(400);
  });

  it('400 — missing destination', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Hello' }]
      })
    });
    expect(res.status).toBe(400);
  });

  it('400 — destination too long (>200 chars)', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Hello' }],
        destination: 'D'.repeat(201)
      })
    });
    expect(res.status).toBe(400);
  });

  it('200 — accepts maximum valid messages array (50 items)', async () => {
    const messages = Array.from({ length: 50 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}`
    }));
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, destination: 'Kyoto' })
    });
    expect(res.status).toBe(200);
  });
});

describe('Body size limit enforcement', () => {
  it('413 — rejects payloads over 50kb', async () => {
    // Generate a payload bigger than 50kb
    const hugeDest = 'X'.repeat(60 * 1024); // 60kb string
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: hugeDest })
    });
    expect(res.status).toBe(413);
  });
});

describe('Error handling', () => {
  it('500 — propagates service errors through errorHandler', async () => {
    // Force geocode to throw
    vi.spyOn(placesService, 'geocode').mockRejectedValueOnce(new Error('DB connection failed'));

    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });
    expect(res.status).toBe(500);
    const data = await res.json();
    expect(data.status).toBe(500);
    // In test env (non-production), message is exposed
    expect(data).toHaveProperty('message');
  });
});
