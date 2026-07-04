import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { placesService } from '../src/services/places.service.js';
import { searchService } from '../src/services/search.service.js';
import { geminiService } from '../src/services/gemini.service.js';

// Helper to temporarily stub fetch
const mockFetch = vi.fn();
vi.spyOn(globalThis, 'fetch').mockImplementation(mockFetch);

describe('WanderSoul Backend Services Unit Tests', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockFetch.mockReset();
    // Reset env variables to fresh test baseline
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    // Restore env variables
    process.env = { ...originalEnv };
  });

  describe('placesService - GOOGLE_MAPS_API_KEY is configured', () => {
    beforeEach(() => {
      process.env.GOOGLE_MAPS_API_KEY = 'TEST_MAPS_KEY';
    });

    it('geocode - should return lat/lng coordinates on success', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          status: 'OK',
          results: [{ geometry: { location: { lat: 10, lng: 20 } } }]
        })
      });

      const coords = await placesService.geocode('Test City');
      expect(coords).toEqual({ lat: 10, lng: 20 });
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('maps.googleapis.com/maps/api/geocode/json'));
    });

    it('geocode - should return Kyoto fallback coordinates on non-OK geocoding status', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({ status: 'ZERO_RESULTS', results: [] })
      });

      const coords = await placesService.geocode('Nonexistent Place');
      // Kyoto coordinates: { lat: 35.0116, lng: 135.7681 }
      expect(coords.lat).toBeCloseTo(35.0116);
      expect(coords.lng).toBeCloseTo(135.7681);
    });

    it('getNearbyCulturalPlaces - should return formatted places on success', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          places: [
            {
              id: 'p1',
              displayName: { text: 'Temple 1' },
              formattedAddress: '1 Temple Road',
              editorialSummary: { text: 'Ancient temple' },
              location: { latitude: 12.34, longitude: 56.78 },
              types: ['church', 'museum'],
              primaryType: 'church',
              rating: 4.7,
              userRatingCount: 99,
              photos: [{ name: 'places/p1/photos/photo1' }]
            }
          ]
        })
      });

      const places = await placesService.getNearbyCulturalPlaces(12, 56);
      expect(places).toHaveLength(1);
      expect(places[0]).toEqual({
        id: 'p1',
        name: 'Temple 1',
        address: '1 Temple Road',
        summary: 'Ancient temple',
        location: { lat: 12.34, lng: 56.78 },
        types: ['church', 'museum'],
        primaryType: 'church',
        rating: 4.7,
        ratingCount: 99,
        photos: ['places/p1/photos/photo1']
      });
    });

    it('getNearbyCulturalPlaces - should fall back to mock data on fetch failures', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));
      const places = await placesService.getNearbyCulturalPlaces(12, 56);
      expect(places).toHaveLength(4); // returns mock places
      expect(places[0].id).toBe('mock_place_1');
    });

    it('getPlaceDetails - should return structured details on success', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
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
        })
      });

      const details = await placesService.getPlaceDetails('p1');
      expect(details.name).toBe('Art Gallery');
      expect(details.website).toBe('http://gallery.example');
      expect(details.reviews[0].author).toBe('John');
    });

    it('getPhotoUrl - should build photo media URL', () => {
      const url = placesService.getPhotoUrl('places/p1/photos/photo1', 500);
      expect(url).toContain('places/p1/photos/photo1/media');
      expect(url).toContain('key=TEST_MAPS_KEY');
      expect(url).toContain('maxWidthPx=500');
    });

    it('findPlaceByName - should return matches from searchText API', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          places: [
            {
              id: 'p2',
              displayName: { text: 'Matched Place' },
              formattedAddress: '77 Match Lane',
              location: { latitude: 34.56, longitude: 12.34 },
              photos: [{ name: 'places/p2/photos/img' }]
            }
          ]
        })
      });

      const res = await placesService.findPlaceByName('Matched Place', 'Kyoto');
      expect(res).toEqual({
        id: 'p2',
        name: 'Matched Place',
        address: '77 Match Lane',
        location: { lat: 34.56, lng: 12.34 },
        photos: ['places/p2/photos/img']
      });
    });

    it('searchPlaces - should return matches from searchText API', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          places: [
            {
              id: 'p3',
              displayName: { text: 'Searched Place' },
              formattedAddress: '88 Search Lane',
              location: { latitude: 35.12, longitude: 135.24 },
              photos: [{ name: 'places/p3/photos/img3' }]
            }
          ]
        })
      });

      const res = await placesService.searchPlaces('temples in Kyoto', 1);
      expect(res).toHaveLength(1);
      expect(res[0].name).toBe('Searched Place');
    });
  });

  describe('placesService - GOOGLE_MAPS_API_KEY is NOT configured', () => {
    beforeEach(() => {
      delete process.env.GOOGLE_MAPS_API_KEY;
    });

    it('geocode - should return Kyoto fallback coordinates directly', async () => {
      const coords = await placesService.geocode('Atlantis');
      expect(coords.lat).toBeCloseTo(35.0116);
      expect(coords.lng).toBeCloseTo(135.7681);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('getNearbyCulturalPlaces - should return mock data directly', async () => {
      const places = await placesService.getNearbyCulturalPlaces(10, 20);
      expect(places).toHaveLength(4);
      expect(places[0].id).toBe('mock_place_1');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('getPlaceDetails - should return mock place details directly', async () => {
      const details = await placesService.getPlaceDetails('mock_place_1');
      expect(details.id).toBe('mock_place_1');
      expect(details.name).toBe('Heritage Sanctuary & Museum');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('getPhotoUrl - should return unsplash placeholder URL', () => {
      const url = placesService.getPhotoUrl('photo_ref');
      expect(url).toContain('images.unsplash.com');
    });

    it('findPlaceByName - should return null directly', async () => {
      const res = await placesService.findPlaceByName('Some Place', 'Kyoto');
      expect(res).toBeNull();
    });

    it('searchPlaces - should return mock data directly', async () => {
      const res = await placesService.searchPlaces('Some Place', 1);
      expect(res).toHaveLength(4);
      expect(res[0].id).toBe('mock_place_1');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('searchService', () => {
    describe('CSE Credentials present', () => {
      beforeEach(() => {
        process.env.GOOGLE_CSE_API_KEY = 'CSE_KEY';
        process.env.GOOGLE_CSE_ID = 'CSE_ID';
      });

      it('webSearch - should query CSE Custom Search API and return results', async () => {
        mockFetch.mockResolvedValueOnce({
          status: 200,
          ok: true,
          json: async () => ({
            items: [
              {
                title: 'Result Title',
                link: 'http://link.com',
                snippet: 'Result Snippet',
                pagemap: { cse_thumbnail: [{ src: 'http://thumb.com' }] }
              }
            ]
          })
        });

        const results = await searchService.webSearch('Test Query');
        expect(results).toHaveLength(1);
        expect(results[0]).toEqual({
          title: 'Result Title',
          url: 'http://link.com',
          snippet: 'Result Snippet',
          thumbnail: 'http://thumb.com'
        });
      });

      it('searchImage - should query CSE for searchType=image', async () => {
        mockFetch.mockResolvedValueOnce({
          status: 200,
          ok: true,
          json: async () => ({
            items: [{ link: 'http://image.com/pic.png' }]
          })
        });

        const url = await searchService.searchImage('Golden Pavilion');
        expect(url).toBe('http://image.com/pic.png');
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('searchType=image'));
      });
    });

    describe('CSE Credentials missing', () => {
      beforeEach(() => {
        delete process.env.GOOGLE_CSE_API_KEY;
        delete process.env.GOOGLE_CSE_ID;
        delete process.env.GEMINI_API_KEY; // Force strategy 3 fallback
      });

      it('webSearch - should return curated redirect list directly', async () => {
        const results = await searchService.webSearch('Jaipur');
        expect(results).toHaveLength(6);
        expect(results[0].title).toContain('Jaipur — Top Cultural Attractions');
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it('searchImage - should return null directly', async () => {
        const url = await searchService.searchImage('Jaipur');
        expect(url).toBeNull();
      });
    });
  });

  describe('geminiService - GEMINI_API_KEY is not configured', () => {
    beforeEach(() => {
      delete process.env.GEMINI_API_KEY;
    });

    it('discoverDestination - should return mock discovery guide structure', async () => {
      const data = await geminiService.discoverDestination('Marrakech');
      expect(data).toHaveProperty('summary');
      expect(data.attractions).toHaveLength(5);
      expect(data.hiddenGems).toHaveLength(3);
    });

    it('generateStory - should return mock storytelling script based on theme', async () => {
      const data = await geminiService.generateStory('Oaxaca', 'Historic Church', 'culinary');
      expect(data.place).toBe('Historic Church');
      expect(data.theme).toBe('culinary');
      expect(data.story).toContain('A Symphony of Spices');
    });

    it('getExperiences - should return mock experiences array', async () => {
      const list = await geminiService.getExperiences('Kyoto');
      expect(list).toHaveLength(4);
      expect(list[0]).toHaveProperty('platform');
    });

    it('suggestEvents - should return mock events array', async () => {
      const list = await geminiService.suggestEvents('Kyoto');
      expect(list).toHaveLength(4);
      expect(list[0]).toHaveProperty('category');
    });
  });
});
