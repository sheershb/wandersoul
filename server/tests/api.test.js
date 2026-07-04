import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import express from 'express';
import { apiRouter } from '../src/routes/api.js';
import { placesService } from '../src/services/places.service.js';
import { geminiService } from '../src/services/gemini.service.js';
import { searchService } from '../src/services/search.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

// Setup local app instance for router testing
const app = express();
app.use(express.json());
app.use('/api', apiRouter);
app.use(errorHandler);

let server;
let baseUrl;

// Spy and Mock Services to prevent external HTTP hits during tests
beforeAll(() => {
  // Mock Places Service Methods
  vi.spyOn(placesService, 'geocode').mockResolvedValue({ lat: 35.0116, lng: 135.7681 });
  vi.spyOn(placesService, 'getNearbyCulturalPlaces').mockResolvedValue([
    {
      id: "test_place_id",
      name: "Mock Historical Temple",
      address: "123 Temple Path, Kyoto",
      location: { lat: 35.015, lng: 135.770 },
      types: ["temple", "tourist_attraction"],
      rating: 4.9,
      ratingCount: 345,
      photos: ["places/test_place_id/photos/photo_ref_1"]
    }
  ]);
  vi.spyOn(placesService, 'searchPlaces').mockResolvedValue([
    {
      id: "searched_place_id",
      name: "Mock Searched Cultural Spot",
      address: "456 Heritage Boulevard, Kyoto",
      location: { lat: 35.020, lng: 135.780 },
      types: ["monument", "tourist_attraction"],
      rating: 4.8,
      ratingCount: 180,
      photos: ["places/searched_place_id/photos/photo_ref_2"]
    }
  ]);
  vi.spyOn(placesService, 'findPlaceByName').mockResolvedValue({
    id: "test_place_id",
    name: "Mock Historical Temple",
    address: "123 Temple Path, Kyoto",
    location: { lat: 35.015, lng: 135.770 },
    photos: ["places/test_place_id/photos/photo_ref_1"]
  });
  vi.spyOn(placesService, 'getPhotoUrl').mockImplementation((ref) => {
    return `https://places.googleapis.com/v1/${ref}/media?key=MOCK_KEY&maxWidthPx=800`;
  });
  vi.spyOn(placesService, 'getPlaceDetails').mockResolvedValue({
    id: "test_place_id",
    name: "Mock Historical Temple",
    address: "123 Temple Path, Kyoto",
    summary: "A beautiful mock temple details response.",
    location: { lat: 35.015, lng: 135.770 },
    rating: 4.9,
    ratingCount: 345,
    website: "https://example.org/temple",
    openingHours: ["Monday: 9 AM - 5 PM"],
    reviews: []
  });

  // Mock Gemini Service Methods
  vi.spyOn(geminiService, 'discoverDestination').mockResolvedValue({
    summary: "Kyoto is the cultural capital of Japan.",
    cultureTips: ["Bow when greeting", "Remove shoes"],
    attractions: [
      {
        name: "Mock Historical Temple",
        type: "Sacred Space",
        description: "An awe-inspiring sanctuary.",
        highlight: "Beautiful gardens",
        recommendedTime: "2 hours"
      }
    ],
    hiddenGems: [
      {
        name: "Secret Tea Atelier",
        description: "Traditional tea whisking experience.",
        howToExperience: "Book 48h in advance"
      }
    ]
  });
  vi.spyOn(geminiService, 'generateStory').mockResolvedValue({
    place: "Mock Historical Temple",
    theme: "historical",
    story: "### The Legends of Temple\n\nMany years ago, a monk...",
    source: "WanderSoul Storyteller"
  });
  vi.spyOn(geminiService, 'getExperiences').mockResolvedValue([
    {
      title: "Traditional Pottery Class",
      description: "Shape your own tea bowl.",
      platform: "Airbnb",
      quote: "Magical evening!",
      url: "https://example.com/pottery",
      rating: 4.95
    }
  ]);
  vi.spyOn(geminiService, 'suggestEvents').mockResolvedValue([
    {
      name: "Lantern Parade",
      date: "August 16",
      description: "Thousands of floating lanterns.",
      category: "Festival",
      location: "Kamo River"
    }
  ]);

  // Mock Search Service Methods
  vi.spyOn(searchService, 'webSearch').mockResolvedValue([
    {
      title: "Kyoto Travel Guide - Lonely Planet",
      url: "https://www.lonelyplanet.com/japan/kyoto",
      snippet: "Discover Kyoto's best sights, temples, and neighborhoods.",
      source: "lonelyplanet.com"
    }
  ]);
  vi.spyOn(searchService, 'searchImage').mockResolvedValue("https://images.unsplash.com/photo-test-search-fallback");

  // Spin up test server
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

afterAll(() => {
  return new Promise((resolve) => {
    server.close(resolve);
  });
});

describe('WanderSoul Backend API Integration Tests', () => {
  
  it('GET /api/config - returns Google Maps client API key configuration', async () => {
    const res = await fetch(`${baseUrl}/api/config`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data).toHaveProperty('googleMapsApiKey');
  });

  it('POST /api/discover - resolves destination, coordinate, attractions, gems and places with images', async () => {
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
    expect(data.cultureTips).toContain('Bow when greeting');
    
    // Attractions should be resolved with locations and image URLs
    expect(data.attractions[0]).toHaveProperty('location');
    expect(data.attractions[0].location).toEqual({ lat: 35.015, lng: 135.770 });
    expect(data.attractions[0].imageUrl).toContain('photo_ref_1');

    // Hidden Gems should be resolved with locations and image URLs
    expect(data.hiddenGems[0]).toHaveProperty('location');
    expect(data.hiddenGems[0].location).toEqual({ lat: 35.015, lng: 135.770 });
    expect(data.hiddenGems[0].imageUrl).toContain('photo_ref_1');
    
    // Real Places should have imageUrl formatted (deduplicated, so returns searched place)
    expect(data.realPlaces[0].imageUrl).toContain('photo_ref_2');
    
    // Original results must contain properties required by the client filters
    expect(data.attractions[0]).toHaveProperty('type'); // AI attraction category
    expect(data.realPlaces[0]).toHaveProperty('types'); // Google Place category array
  });

  it('POST /api/discover - validation error when destination is missing', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.status).toBe(400);
    expect(data.message).toBe('Validation failed');
  });

  it('POST /api/story - generates an immersive story narrative', async () => {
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

  it('POST /api/story - validation error when theme is invalid', async () => {
    const res = await fetch(`${baseUrl}/api/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destination: 'Kyoto',
        place: 'Mock Historical Temple',
        theme: 'invalid-theme'
      })
    });
    
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.errors[0].msg).toBe('Invalid theme');
  });

  it('POST /api/experiences - fetches grounded Airbnb & Reddit traveler insights', async () => {
    const res = await fetch(`${baseUrl}/api/experiences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });
    
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.experiences[0].title).toBe('Traditional Pottery Class');
    expect(data.experiences[0].platform).toBe('Airbnb');
  });

  it('POST /api/events - fetches event recommendations', async () => {
    const res = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Kyoto' })
    });
    
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.events[0].name).toBe('Lantern Parade');
    expect(data.events[0].location).toBe('Kamo River');
  });

  it('GET /api/search - queries web Custom Search Engine', async () => {
    const res = await fetch(`${baseUrl}/api/search?q=Kyoto`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.results[0].title).toContain('Lonely Planet');
  });

  it('GET /api/places/nearby - retrieves nearby cultural landmarks by coords', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116&lng=135.7681&radius=3000`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.places[0].name).toBe('Mock Historical Temple');
  });

  it('GET /api/places/nearby - validation error with missing coords', async () => {
    const res = await fetch(`${baseUrl}/api/places/nearby?lat=35.0116`);
    expect(res.status).toBe(400);
  });

  it('GET /api/places/:id - returns detailed place profile', async () => {
    const res = await fetch(`${baseUrl}/api/places/test_place_id`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(200);
    expect(data.details.name).toBe('Mock Historical Temple');
    expect(data.details.summary).toBe('A beautiful mock temple details response.');
  });
});
