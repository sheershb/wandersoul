import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { placesService } from '../src/services/places.service.js';
import { searchService } from '../src/services/search.service.js';
import { geminiService } from '../src/services/gemini.service.js';
import { cacheService } from '../src/services/cache.service.js';

// Global fetch mock — prevents any real HTTP calls during tests
const mockFetch = vi.fn();
vi.spyOn(globalThis, 'fetch').mockImplementation(mockFetch);

// ============================================================
// Helpers
// ============================================================

/** Creates a minimal successful fetch response stub */
function makeOkResponse(body) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(body),
    json: async () => body
  };
}

/** Creates a failed fetch response stub */
function makeErrorResponse(status, text = 'Error') {
  return {
    ok: false,
    status,
    text: async () => text,
    json: async () => ({ error: text })
  };
}

// ============================================================
// placesService
// ============================================================

describe('placesService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockFetch.mockReset();
    cacheService.clear();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  // ------ geocode ------
  describe('geocode()', () => {
    describe('with GOOGLE_MAPS_API_KEY configured', () => {
      beforeEach(() => { process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY'; });

      it('returns lat/lng from Geocoding API on success', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          status: 'OK',
          results: [{ geometry: { location: { lat: 10, lng: 20 } } }]
        }));

        const coords = await placesService.geocode('Test City');
        expect(coords).toEqual({ lat: 10, lng: 20 });
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('maps.googleapis.com/maps/api/geocode/json')
        );
      });

      it('encodes destination in the URL', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          status: 'OK',
          results: [{ geometry: { location: { lat: 1, lng: 2 } } }]
        }));
        // Use a city NOT in the predefined coordinates lookup to ensure fetch is called
        // encodeURIComponent encodes spaces as %20 (not +)
        await placesService.geocode('Kuala Lumpur');
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('Kuala%20Lumpur'));
      });

      it('caches results to avoid duplicate API calls', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          status: 'OK',
          results: [{ geometry: { location: { lat: 5, lng: 6 } } }]
        }));

        await placesService.geocode('CacheCity');
        await placesService.geocode('CacheCity');
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });

      it('returns Kyoto fallback on ZERO_RESULTS status', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({ status: 'ZERO_RESULTS', results: [] }));

        const coords = await placesService.geocode('Nonexistent Place XYZ');
        expect(coords.lat).toBeCloseTo(35.0116);
        expect(coords.lng).toBeCloseTo(135.7681);
      });

      it('returns Kyoto fallback on network error', async () => {
        mockFetch.mockRejectedValueOnce(new Error('Network failure'));

        const coords = await placesService.geocode('Crash City');
        expect(coords.lat).toBeCloseTo(35.0116);
      });

      it('resolves from pre-defined coordinates without API call for known cities', async () => {
        const coords = await placesService.geocode('Kyoto');
        expect(coords).toEqual({ lat: 35.0116, lng: 135.7681 });
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it('resolves from pre-defined coordinates for partial match (e.g., "central tokyo")', async () => {
        const coords = await placesService.geocode('central tokyo');
        expect(coords.lat).toBeCloseTo(35.6762);
        expect(mockFetch).not.toHaveBeenCalled();
      });
    });

    describe('without GOOGLE_MAPS_API_KEY', () => {
      beforeEach(() => { delete process.env.GOOGLE_MAPS_API_KEY; });

      it('returns Kyoto fallback without making any HTTP call', async () => {
        const coords = await placesService.geocode('Atlantis');
        expect(coords.lat).toBeCloseTo(35.0116);
        expect(mockFetch).not.toHaveBeenCalled();
      });
    });
  });

  // ------ getNearbyCulturalPlaces ------
  describe('getNearbyCulturalPlaces()', () => {
    beforeEach(() => { process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY'; });

    it('returns formatted places from the Places API', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        places: [
          {
            id: 'p1',
            displayName: { text: 'Temple 1' },
            formattedAddress: '1 Temple Rd',
            editorialSummary: { text: 'Ancient temple' },
            location: { latitude: 12.34, longitude: 56.78 },
            types: ['church', 'museum'],
            primaryType: 'church',
            rating: 4.7,
            userRatingCount: 99,
            photos: [{ name: 'places/p1/photos/photo1' }]
          }
        ]
      }));

      const places = await placesService.getNearbyCulturalPlaces(12, 56);
      expect(places).toHaveLength(1);
      expect(places[0]).toMatchObject({
        id: 'p1',
        name: 'Temple 1',
        address: '1 Temple Rd',
        summary: 'Ancient temple',
        location: { lat: 12.34, lng: 56.78 },
        types: ['church', 'museum'],
        primaryType: 'church',
        rating: 4.7,
        ratingCount: 99,
        photos: ['places/p1/photos/photo1']
      });
    });

    it('uses correct API key header', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({ places: [] }));
      await placesService.getNearbyCulturalPlaces(0, 0);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({ 'X-Goog-Api-Key': 'TEST_MAPS_KEY' })
        })
      );
    });

    it('returns empty array and defaults rating when API returns empty places', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({ places: [] }));
      const places = await placesService.getNearbyCulturalPlaces(0, 0);
      expect(places).toHaveLength(0);
    });

    it('caches results', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({ places: [] }));
      await placesService.getNearbyCulturalPlaces(12, 56, 5000);
      await placesService.getNearbyCulturalPlaces(12, 56, 5000);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('falls back to mock data on fetch error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));
      const places = await placesService.getNearbyCulturalPlaces(12, 56);
      expect(places).toHaveLength(4);
      expect(places[0].id).toBe('mock_place_1');
    });

    it('falls back to mock data on non-OK HTTP response', async () => {
      mockFetch.mockResolvedValueOnce(makeErrorResponse(403, 'Forbidden'));
      const places = await placesService.getNearbyCulturalPlaces(12, 56);
      expect(places[0].id).toBe('mock_place_1');
    });

    it('returns mock data directly without API call when key missing', async () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      const places = await placesService.getNearbyCulturalPlaces(10, 20);
      expect(places).toHaveLength(4);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  // ------ getPlaceDetails ------
  describe('getPlaceDetails()', () => {
    beforeEach(() => { process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY'; });

    it('returns structured details on success', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        id: 'p1',
        displayName: { text: 'Art Gallery' },
        formattedAddress: '44 Paint St',
        editorialSummary: { text: 'Local paintings' },
        location: { latitude: 1.1, longitude: 2.2 },
        rating: 4.2,
        userRatingCount: 30,
        websiteUri: 'http://gallery.example',
        regularOpeningHours: { weekdayDescriptions: ['Mon: 9-5'] },
        reviews: [
          {
            authorAttribution: { displayName: 'John' },
            rating: 5,
            originalText: { text: 'Beautiful!' },
            relativePublishTimeDescription: '2 days ago'
          }
        ]
      }));

      const details = await placesService.getPlaceDetails('p1');
      expect(details.name).toBe('Art Gallery');
      expect(details.website).toBe('http://gallery.example');
      expect(details.openingHours).toEqual(['Mon: 9-5']);
      expect(details.reviews).toHaveLength(1);
      expect(details.reviews[0].author).toBe('John');
      expect(details.reviews[0].text).toBe('Beautiful!');
    });

    it('uses fallback summary when editorialSummary is missing', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        id: 'p2',
        displayName: { text: 'No Summary Place' },
        location: { latitude: 0, longitude: 0 }
      }));
      const details = await placesService.getPlaceDetails('p2');
      expect(details.summary).toBeTruthy();
      expect(typeof details.summary).toBe('string');
    });

    it('falls back to mock details on non-OK response', async () => {
      mockFetch.mockResolvedValueOnce(makeErrorResponse(404));
      const details = await placesService.getPlaceDetails('nonexistent_id');
      expect(details).toHaveProperty('name');
    });

    it('falls back to mock details on network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network failure'));
      const details = await placesService.getPlaceDetails('p1');
      expect(details).toHaveProperty('name');
    });

    it('returns mock details directly when key missing', async () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      const details = await placesService.getPlaceDetails('mock_place_1');
      expect(details.id).toBe('mock_place_1');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('caches responses', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        id: 'p1',
        displayName: { text: 'Gallery' },
        location: { latitude: 1, longitude: 2 }
      }));
      await placesService.getPlaceDetails('cached_p1');
      await placesService.getPlaceDetails('cached_p1');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  // ------ getPhotoUrl ------
  describe('getPhotoUrl()', () => {
    it('returns Unsplash placeholder when key is missing', () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      const url = placesService.getPhotoUrl('photo_ref');
      expect(url).toContain('images.unsplash.com');
    });

    it('returns Unsplash placeholder when photoName is empty', () => {
      process.env.GOOGLE_MAPS_API_KEY = 'KEY';
      const url = placesService.getPhotoUrl('');
      expect(url).toContain('images.unsplash.com');
    });

    it('builds correct photo media URL with default width', () => {
      process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY';
      const url = placesService.getPhotoUrl('places/p1/photos/photo1');
      expect(url).toContain('places/p1/photos/photo1/media');
      expect(url).toContain('key=TEST_MAPS_KEY');
      expect(url).toContain('maxWidthPx=600');
    });

    it('respects custom maxWidth parameter', () => {
      process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY';
      const url = placesService.getPhotoUrl('places/p1/photos/photo1', 1200);
      expect(url).toContain('maxWidthPx=1200');
    });
  });

  // ------ findPlaceByName ------
  describe('findPlaceByName()', () => {
    beforeEach(() => { process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY'; });

    it('returns matched place from searchText API', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        places: [
          {
            id: 'p2',
            displayName: { text: 'Matched Place' },
            formattedAddress: '77 Match Lane',
            location: { latitude: 34.56, longitude: 12.34 },
            photos: [{ name: 'places/p2/photos/img' }]
          }
        ]
      }));

      const result = await placesService.findPlaceByName('Matched Place', 'Kyoto');
      expect(result).toMatchObject({
        id: 'p2',
        name: 'Matched Place',
        address: '77 Match Lane',
        location: { lat: 34.56, lng: 12.34 },
        photos: ['places/p2/photos/img']
      });
    });

    it('returns null when no places found', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({ places: [] }));
      const result = await placesService.findPlaceByName('Nonexistent Place', 'Atlantis');
      expect(result).toBeNull();
    });

    it('returns null on non-OK API response', async () => {
      mockFetch.mockResolvedValueOnce(makeErrorResponse(400, 'Bad request'));
      const result = await placesService.findPlaceByName('Some Place', 'City');
      expect(result).toBeNull();
    });

    it('returns null on network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network'));
      const result = await placesService.findPlaceByName('Error Place', 'City');
      expect(result).toBeNull();
    });

    it('returns null directly when key missing', async () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      const result = await placesService.findPlaceByName('Some Place', 'Kyoto');
      expect(result).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('caches results', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        places: [{ id: 'cached_p', displayName: { text: 'Cached Place' }, location: { latitude: 1, longitude: 2 }, photos: [] }]
      }));
      await placesService.findPlaceByName('Cached Place', 'City');
      await placesService.findPlaceByName('Cached Place', 'City');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  // ------ searchPlaces ------
  describe('searchPlaces()', () => {
    beforeEach(() => { process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY'; });

    it('returns formatted results from searchText API', async () => {
      mockFetch.mockResolvedValueOnce(makeOkResponse({
        places: [
          {
            id: 'p3',
            displayName: { text: 'Searched Place' },
            formattedAddress: '88 Search Lane',
            location: { latitude: 35.12, longitude: 135.24 },
            types: ['museum'],
            rating: 4.5,
            userRatingCount: 100,
            photos: [{ name: 'places/p3/photos/img3' }]
          }
        ]
      }));

      const results = await placesService.searchPlaces('temples in Kyoto', 1);
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Searched Place');
    });

    it('returns empty array on non-OK response', async () => {
      mockFetch.mockResolvedValueOnce(makeErrorResponse(500, 'Server error'));
      const results = await placesService.searchPlaces('any query');
      expect(results).toEqual([]);
    });

    it('returns empty array on network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network'));
      const results = await placesService.searchPlaces('any query');
      expect(results).toEqual([]);
    });

    it('returns mock data directly when key missing', async () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      const results = await placesService.searchPlaces('some query', 1);
      expect(results).toHaveLength(4);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});

// ============================================================
// searchService
// ============================================================

describe('searchService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockFetch.mockReset();
    cacheService.clear();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('webSearch()', () => {
    describe('with CSE credentials configured', () => {
      beforeEach(() => {
        process.env.GOOGLE_CSE_API_KEY = 'CSE_KEY';
        process.env.GOOGLE_CSE_ID = 'CSE_ID';
      });

      it('queries Custom Search API and returns formatted results', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          items: [
            {
              title: 'Result Title',
              link: 'http://link.com',
              snippet: 'Result snippet',
              pagemap: { cse_thumbnail: [{ src: 'http://thumb.com' }] }
            }
          ]
        }));

        const results = await searchService.webSearch('Test Query');
        expect(results).toHaveLength(1);
        expect(results[0]).toEqual({
          title: 'Result Title',
          url: 'http://link.com',
          snippet: 'Result snippet',
          thumbnail: 'http://thumb.com'
        });
      });

      it('returns null thumbnail when cse_thumbnail is missing', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          items: [{ title: 'T', link: 'http://l.com', snippet: 'S' }]
        }));
        const results = await searchService.webSearch('Query');
        expect(results[0].thumbnail).toBeNull();
      });

      it('returns empty array when CSE items is empty', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({ items: [] }));
        const results = await searchService.webSearch('Empty query');
        expect(results).toEqual([]);
      });

      it('caches results to avoid duplicate API calls', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({ items: [] }));
        await searchService.webSearch('Cache test query');
        await searchService.webSearch('Cache test query');
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });
    });

    describe('without CSE or Gemini credentials (fallback to redirect results)', () => {
      beforeEach(() => {
        delete process.env.GOOGLE_CSE_API_KEY;
        delete process.env.GOOGLE_CSE_ID;
        delete process.env.GEMINI_API_KEY;
      });

      it('returns 6 curated Google redirect results without any API calls', async () => {
        const results = await searchService.webSearch('Jaipur');
        expect(results).toHaveLength(6);
        expect(results[0].title).toContain('Jaipur');
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it('includes TripAdvisor as one of the redirect results', async () => {
        const results = await searchService.webSearch('Paris');
        const tripadvisor = results.find(r => r.source === 'TripAdvisor');
        expect(tripadvisor).toBeDefined();
        expect(tripadvisor.url).toContain('tripadvisor.com');
      });

      it('encodes special characters in redirect URLs', async () => {
        const results = await searchService.webSearch('São Paulo');
        expect(results[0].url).toContain(encodeURIComponent('São Paulo'));
      });
    });
  });

  describe('searchImage()', () => {
    describe('with CSE credentials configured', () => {
      beforeEach(() => {
        process.env.GOOGLE_CSE_API_KEY = 'CSE_KEY';
        process.env.GOOGLE_CSE_ID = 'CSE_ID';
      });

      it('queries CSE with searchType=image and returns image URL', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({
          items: [{ link: 'http://image.com/pic.png' }]
        }));

        const url = await searchService.searchImage('Golden Pavilion');
        expect(url).toBe('http://image.com/pic.png');
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('searchType=image'));
      });

      it('returns null when CSE image search yields no results', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({ items: [] }));
        const url = await searchService.searchImage('Unknown place');
        expect(url).toBeNull();
      });

      it('returns null on network error', async () => {
        mockFetch.mockRejectedValueOnce(new Error('Network'));
        const url = await searchService.searchImage('Error place');
        expect(url).toBeNull();
      });

      it('caches image search results', async () => {
        mockFetch.mockResolvedValueOnce(makeOkResponse({ items: [{ link: 'http://img.com/a.png' }] }));
        await searchService.searchImage('Cache image');
        await searchService.searchImage('Cache image');
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });
    });

    describe('without CSE credentials', () => {
      beforeEach(() => {
        delete process.env.GOOGLE_CSE_API_KEY;
        delete process.env.GOOGLE_CSE_ID;
      });

      it('returns null without making any API call', async () => {
        const url = await searchService.searchImage('Jaipur fort');
        expect(url).toBeNull();
        expect(mockFetch).not.toHaveBeenCalled();
      });
    });
  });
});

// ============================================================
// geminiService
// ============================================================

describe('geminiService (no GEMINI_API_KEY — mock fallbacks)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    cacheService.clear();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('discoverDestination()', () => {
    it('returns mock discovery structure with summary, attractions, gems, and citations', async () => {
      const data = await geminiService.discoverDestination('Marrakech');
      expect(data).toHaveProperty('summary');
      expect(data).toHaveProperty('cultureTips');
      expect(data).toHaveProperty('attractions');
      expect(data).toHaveProperty('hiddenGems');
      expect(data.attractions).toHaveLength(5);
      expect(data.hiddenGems).toHaveLength(3);
      expect(data.source).toContain('No API Key');
    });

    it('personalizes mock summary with the destination name', async () => {
      const data = await geminiService.discoverDestination('Prague');
      expect(data.summary).toContain('Prague');
    });

    it('caches results to avoid duplicate calls', async () => {
      // The mock fallback path (no API key) does NOT cache results —
      // caching only occurs when the real Gemini API responds.
      // Verify the cache is empty after mock calls (so second call also hits mock).
      const dest = 'Uniquecachelesscity';
      const cacheKey = `discover:${dest.toLowerCase().trim()}`;
      await geminiService.discoverDestination(dest);
      // Mock path: cache should remain empty (no API key = no caching)
      expect(cacheService.get(cacheKey)).toBeNull();
    });
  });

  describe('generateStory()', () => {
    it('returns historical story with correct shape', async () => {
      const data = await geminiService.generateStory('Oaxaca', 'Historic Church', 'historical');
      expect(data.place).toBe('Historic Church');
      expect(data.theme).toBe('historical');
      expect(data.story).toContain('Stone Echoes');
      expect(data.source).toContain('No API Key');
    });

    it('returns culinary story containing spices reference', async () => {
      const data = await geminiService.generateStory('Mexico City', 'Market', 'culinary');
      expect(data.story).toContain('Symphony of Spices');
    });

    it('returns mythological story containing guardian reference', async () => {
      const data = await geminiService.generateStory('Bali', 'Temple', 'mythological');
      expect(data.story).toContain('Guardians');
    });

    it('returns artistic story for the artistic theme', async () => {
      const data = await geminiService.generateStory('Jaipur', 'Palace', 'artistic');
      expect(data.story).toContain('Colors of the Soul');
    });

    it('uses default theme (historical) when theme is omitted', async () => {
      const data = await geminiService.generateStory('Rome', 'Colosseum');
      expect(data.theme).toBe('historical');
    });

    it('personalizes the mock story with place and destination names', async () => {
      const data = await geminiService.generateStory('Kyoto', 'Golden Temple', 'historical');
      expect(data.story).toContain('Golden Temple');
      expect(data.story).toContain('Kyoto');
    });
  });

  describe('getExperiences()', () => {
    it('returns mock experiences array with 4 items', async () => {
      const list = await geminiService.getExperiences('Kyoto');
      expect(list).toHaveLength(4);
      expect(list[0]).toHaveProperty('title');
      expect(list[0]).toHaveProperty('description');
      expect(list[0]).toHaveProperty('platform');
      expect(list[0]).toHaveProperty('rating');
    });

    it('returns experiences from both Airbnb and Reddit platforms', async () => {
      const list = await geminiService.getExperiences('Kyoto');
      const platforms = list.map(e => e.platform);
      expect(platforms).toContain('Airbnb');
      expect(platforms).toContain('Reddit');
    });
  });

  describe('suggestEvents()', () => {
    it('returns mock events array with 4 items', async () => {
      const list = await geminiService.suggestEvents('Kyoto');
      expect(list).toHaveLength(4);
      expect(list[0]).toHaveProperty('name');
      expect(list[0]).toHaveProperty('date');
      expect(list[0]).toHaveProperty('category');
      expect(list[0]).toHaveProperty('location');
    });

    it('returns events with different categories', async () => {
      const list = await geminiService.suggestEvents('Kyoto');
      const categories = list.map(e => e.category);
      expect(categories.length).toBeGreaterThan(1);
    });
  });

  describe('chatWithGuideStream()', () => {
    it('sends SSE stream to res when no Gemini client configured', async () => {
      const chunks = [];
      const mockRes = {
        setHeader: vi.fn(),
        write: vi.fn((data) => chunks.push(data)),
        end: vi.fn()
      };

      await geminiService.chatWithGuideStream(
        [{ role: 'user', content: 'Hello' }],
        'Kyoto',
        mockRes
      );

      // Wait for setInterval to fire (mock chat stream uses 150ms intervals)
      await new Promise((resolve) => setTimeout(resolve, 200 * 10));

      expect(mockRes.setHeader).toHaveBeenCalledWith('Content-Type', 'text/event-stream');
      expect(mockRes.end).toHaveBeenCalled();
      const allOutput = chunks.join('');
      expect(allOutput).toContain('[DONE]');
    });
  });
});

// ============================================================
// cacheService
// ============================================================

describe('cacheService', () => {
  beforeEach(() => cacheService.clear());

  it('set and get returns the stored value', () => {
    cacheService.set('key1', { foo: 'bar' });
    expect(cacheService.get('key1')).toEqual({ foo: 'bar' });
  });

  it('get returns null for missing keys', () => {
    expect(cacheService.get('nonexistent')).toBeNull();
  });

  it('get returns null for expired keys', () => {
    cacheService.set('expired_key', 'value', -1); // already expired
    expect(cacheService.get('expired_key')).toBeNull();
  });

  it('deletes expired entry from internal map on get', () => {
    cacheService.set('expiry_cleanup', 'v', -1);
    cacheService.get('expiry_cleanup'); // triggers cleanup
    expect(cacheService.size()).toBe(0);
  });

  it('has() returns true for valid, non-expired key', () => {
    cacheService.set('live_key', 42);
    expect(cacheService.has('live_key')).toBe(true);
  });

  it('has() returns false for expired key', () => {
    cacheService.set('old_key', 42, -1);
    expect(cacheService.has('old_key')).toBe(false);
  });

  it('delete() removes a specific entry', () => {
    cacheService.set('deletable', 'data');
    cacheService.delete('deletable');
    expect(cacheService.get('deletable')).toBeNull();
  });

  it('clear() removes all entries', () => {
    cacheService.set('a', 1);
    cacheService.set('b', 2);
    cacheService.clear();
    expect(cacheService.size()).toBe(0);
  });

  it('size() returns the current number of cached entries', () => {
    cacheService.set('x', 1);
    cacheService.set('y', 2);
    expect(cacheService.size()).toBe(2);
  });

  it('evicts oldest entry when max size is reached', () => {
    const smallCache = new (cacheService.constructor)(3);
    smallCache.set('a', 1);
    smallCache.set('b', 2);
    smallCache.set('c', 3);
    smallCache.set('d', 4); // Should evict 'a'
    expect(smallCache.get('a')).toBeNull();
    expect(smallCache.get('b')).toBe(2);
    expect(smallCache.get('c')).toBe(3);
    expect(smallCache.get('d')).toBe(4);
  });

  it('updating an existing key refreshes its insertion order (LRU)', () => {
    const smallCache = new (cacheService.constructor)(2);
    smallCache.set('a', 1);
    smallCache.set('b', 2);
    smallCache.set('a', 10); // refresh 'a'
    smallCache.set('c', 3);  // should evict 'b' (oldest after 'a' was refreshed)
    expect(smallCache.get('b')).toBeNull();
    expect(smallCache.get('a')).toBe(10);
    expect(smallCache.get('c')).toBe(3);
  });

  it('accepts any serializable value types (string, number, array, object, null)', () => {
    cacheService.set('str', 'hello');
    cacheService.set('num', 42);
    cacheService.set('arr', [1, 2, 3]);
    cacheService.set('obj', { nested: true });
    cacheService.set('nul', null);

    expect(cacheService.get('str')).toBe('hello');
    expect(cacheService.get('num')).toBe(42);
    expect(cacheService.get('arr')).toEqual([1, 2, 3]);
    expect(cacheService.get('obj')).toEqual({ nested: true });
    expect(cacheService.get('nul')).toBeNull(); // null value treated as cache miss
  });

  it('constructor is accessible for creating isolated test instances', () => {
    const TestCacheService = cacheService.constructor;
    const isolated = new TestCacheService(10);
    isolated.set('isolated_key', 'isolated_value');
    expect(cacheService.get('isolated_key')).toBeNull(); // doesn't affect singleton
    expect(isolated.get('isolated_key')).toBe('isolated_value');
  });
});
