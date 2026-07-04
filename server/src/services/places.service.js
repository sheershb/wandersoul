import dotenv from 'dotenv';
import { cacheService } from './cache.service.js';

dotenv.config();

const getMapsKey = () => process.env.GOOGLE_MAPS_API_KEY;

// Pre-defined coordinates for popular cultural destinations
const PREDEFINED_COORDINATES = {
  kyoto: { lat: 35.0116, lng: 135.7681 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  marrakech: { lat: 31.6295, lng: -7.9811 },
  oaxaca: { lat: 17.0732, lng: -96.7266 },
  rome: { lat: 41.9028, lng: 12.4964 },
  cairo: { lat: 30.0444, lng: 31.2357 },
  cusco: { lat: -13.5320, lng: -71.9675 },
  // Indian cities
  indore: { lat: 22.7196, lng: 75.8577 },
  delhi: { lat: 28.6139, lng: 77.2090 },
  mumbai: { lat: 19.0760, lng: 72.8777 },
  varanasi: { lat: 25.3176, lng: 82.9739 },
  udaipur: { lat: 24.5854, lng: 73.7125 },
  agra: { lat: 27.1767, lng: 78.0081 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  goa: { lat: 15.2993, lng: 74.1240 },
  jodhpur: { lat: 26.2389, lng: 73.0243 },
  mysore: { lat: 12.2958, lng: 76.6394 },
  amritsar: { lat: 31.6340, lng: 74.8723 },
  rishikesh: { lat: 30.0869, lng: 78.2676 },
  hampi: { lat: 15.3350, lng: 76.4600 },
  // Asian cities
  tokyo: { lat: 35.6762, lng: 139.6503 },
  bangkok: { lat: 13.7563, lng: 100.5018 },
  bali: { lat: -8.3405, lng: 115.0920 },
  singapore: { lat: 1.3521, lng: 103.8198 },
  seoul: { lat: 37.5665, lng: 126.9780 },
  hanoi: { lat: 21.0285, lng: 105.8542 },
  beijing: { lat: 39.9042, lng: 116.4074 },
  shanghai: { lat: 31.2304, lng: 121.4737 },
  kathmandu: { lat: 27.7172, lng: 85.3240 },
  // European cities
  paris: { lat: 48.8566, lng: 2.3522 },
  london: { lat: 51.5074, lng: -0.1278 },
  barcelona: { lat: 41.3874, lng: 2.1686 },
  athens: { lat: 37.9838, lng: 23.7275 },
  istanbul: { lat: 41.0082, lng: 28.9784 },
  florence: { lat: 43.7696, lng: 11.2558 },
  prague: { lat: 50.0755, lng: 14.4378 },
  amsterdam: { lat: 52.3676, lng: 4.9041 },
  vienna: { lat: 48.2082, lng: 16.3738 },
  lisbon: { lat: 38.7223, lng: -9.1393 },
  // Americas
  'mexico city': { lat: 19.4326, lng: -99.1332 },
  'buenos aires': { lat: -34.6037, lng: -58.3816 },
  havana: { lat: 23.1136, lng: -82.3666 },
  'new york': { lat: 40.7128, lng: -74.0060 },
  // African cities
  fez: { lat: 34.0181, lng: -5.0078 },
  'cape town': { lat: -33.9249, lng: 18.4241 },
  // Middle East
  jerusalem: { lat: 31.7683, lng: 35.2137 },
  dubai: { lat: 25.2048, lng: 55.2708 },
  petra: { lat: 30.3285, lng: 35.4444 },
};

export const placesService = {
  /**
   * Geocode a destination name to coordinates
   * @param {string} destination 
   */
  async geocode(destination) {
    const query = destination.toLowerCase().trim();
    
    // Check local lookup first
    for (const key of Object.keys(PREDEFINED_COORDINATES)) {
      if (query.includes(key)) {
        return PREDEFINED_COORDINATES[key];
      }
    }

    const cacheKey = `geocode:${query}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!getMapsKey()) {
      console.warn('[Places Service]: GOOGLE_MAPS_API_KEY is not defined. Returning default coordinates (Kyoto).');
      return PREDEFINED_COORDINATES.kyoto;
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(destination)}&key=${getMapsKey()}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.status === 'OK' && data.results?.[0]?.geometry?.location) {
        const { lat, lng } = data.results[0].geometry.location;
        const coords = { lat, lng };
        cacheService.set(cacheKey, coords);
        return coords;
      }
      
      console.warn('[Places Service]: Geocoding failed with status:', data.status);
      return PREDEFINED_COORDINATES.kyoto; // Fallback
    } catch (error) {
      console.error('[Places Service]: Geocoding error:', error);
      return PREDEFINED_COORDINATES.kyoto;
    }
  },

  /**
   * Find nearby cultural places (museums, historical sites, attractions, food)
   * Uses Places API (New) searchNearby endpoint
   */
  async getNearbyCulturalPlaces(lat, lng, radius = 5000) {
    const cacheKey = `nearby:${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!getMapsKey()) {
      return getMockNearbyPlaces(lat, lng);
    }

    try {
      const url = 'https://places.googleapis.com/v1/places:searchNearby';
      const body = {
        includedTypes: [
          'museum', 
          'tourist_attraction', 
          'historical_landmark', 
          'church', 
          'hindu_temple', 
          'mosque', 
          'buddhist_temple',
          'synagogue',
          'art_gallery',
          'cultural_center',
          'market',
          'restaurant'
        ],
        maxResultCount: 20,
        rankPreference: 'POPULARITY',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: radius
          }
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': getMapsKey(),
          'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.editorialSummary,places.location,places.types,places.primaryType,places.rating,places.userRatingCount,places.photos'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Google Places API returned ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      const results = (data.places || []).map(p => ({
        id: p.id,
        name: p.displayName?.text || 'Cultural Attraction',
        address: p.formattedAddress,
        summary: p.editorialSummary?.text || '',
        location: {
          lat: p.location?.latitude,
          lng: p.location?.longitude
        },
        types: p.types || [],
        primaryType: p.primaryType || '',
        rating: p.rating || 4.5,
        ratingCount: p.userRatingCount || 0,
        photos: (p.photos || []).map(photo => photo.name)
      }));
      cacheService.set(cacheKey, results);
      return results;
    } catch (error) {
      console.error('[Places Service]: Error searching nearby places:', error);
      return getMockNearbyPlaces(lat, lng);
    }
  },

  /**
   * Get detail for a specific place
   */
  async getPlaceDetails(placeId) {
    const cacheKey = `details:${placeId}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!getMapsKey()) {
      return getMockPlaceDetail(placeId);
    }

    try {
      const url = `https://places.googleapis.com/v1/places/${placeId}?fields=id,displayName,formattedAddress,editorialSummary,location,rating,userRatingCount,regularOpeningHours,websiteUri,reviews&key=${getMapsKey()}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Google Places API Details returned ${response.status}`);
      }

      const p = await response.json();
      const details = {
        id: p.id,
        name: p.displayName?.text,
        address: p.formattedAddress,
        summary: p.editorialSummary?.text || 'Historical cultural landmark showcasing the unique heritage and local design of the area.',
        location: {
          lat: p.location?.latitude,
          lng: p.location?.longitude
        },
        rating: p.rating || 4.5,
        ratingCount: p.userRatingCount || 0,
        website: p.websiteUri,
        openingHours: p.regularOpeningHours?.weekdayDescriptions || [],
        reviews: (p.reviews || []).map(r => ({
          author: r.authorAttribution?.displayName || 'Traveler',
          rating: r.rating,
          text: r.originalText?.text || r.text?.text,
          time: r.relativePublishTimeDescription
        }))
      };
      cacheService.set(cacheKey, details);
      return details;
    } catch (error) {
      console.error('[Places Service]: Error getting place details:', error);
      return getMockPlaceDetail(placeId);
    }
  },

  /**
   * Get a public Photo URL for a place photo reference
   * Google Places API (New) returns photos as 'places/PLACE_ID/photos/PHOTO_ID'
   */
  getPhotoUrl(photoName, maxWidth = 600) {
    if (!getMapsKey() || !photoName) {
      // Returns a premium Unsplash placeholder for cultural travels
      return 'https://images.unsplash.com/photo-1542044896530-05d85be9b11a?auto=format&fit=crop&q=80&w=800';
    }
    return `https://places.googleapis.com/v1/${photoName}/media?key=${getMapsKey()}&maxWidthPx=${maxWidth}`;
  },

  /**
   * Search for a place by name and destination to resolve its coordinates and photos
   */
  async findPlaceByName(name, destination) {
    const cacheKey = `find:${name.toLowerCase().trim()}:${destination.toLowerCase().trim()}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!getMapsKey()) {
      return null;
    }
    try {
      const query = `${name}, ${destination}`;
      const url = 'https://places.googleapis.com/v1/places:searchText';
      const body = {
        textQuery: query,
        maxResultCount: 1
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': getMapsKey(),
          'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.photos'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[Places Service]: Text search failed: ${response.status} - ${errorText}`);
        return null;
      }

      const data = await response.json();
      const place = data.places?.[0];
      if (place) {
        const result = {
          id: place.id,
          name: place.displayName?.text,
          address: place.formattedAddress,
          location: {
            lat: place.location?.latitude,
            lng: place.location?.longitude
          },
          photos: (place.photos || []).map(photo => photo.name)
        };
        cacheService.set(cacheKey, result);
        return result;
      }
      return null;
    } catch (error) {
      console.error(`[Places Service]: Error in findPlaceByName for "${name}":`, error);
      return null;
    }
  },

  /**
   * Search for multiple places using Google Places Text Search API
   */
  async searchPlaces(query, maxResults = 10) {
    const cacheKey = `search:${query.toLowerCase().trim()}:${maxResults}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!getMapsKey()) {
      return getMockNearbyPlaces(35.0116, 135.7681);
    }
    try {
      const url = 'https://places.googleapis.com/v1/places:searchText';
      const body = {
        textQuery: query,
        maxResultCount: maxResults
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': getMapsKey(),
          'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.editorialSummary,places.location,places.types,places.primaryType,places.rating,places.userRatingCount,places.photos'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[Places Service]: General search failed: ${response.status} - ${errorText}`);
        return [];
      }

      const data = await response.json();
      const results = (data.places || []).map(place => ({
        id: place.id,
        name: place.displayName?.text,
        address: place.formattedAddress,
        summary: place.editorialSummary?.text,
        location: {
          lat: place.location?.latitude,
          lng: place.location?.longitude
        },
        types: place.types || [],
        primaryType: place.primaryType || null,
        rating: place.rating || null,
        ratingCount: place.userRatingCount || 0,
        photos: (place.photos || []).map(p => p.name)
      }));
      cacheService.set(cacheKey, results);
      return results;
    } catch (error) {
      console.error(`[Places Service]: Error in searchPlaces for "${query}":`, error);
      return [];
    }
  }
};

// ==========================================
// MOCK DATA FALLBACKS (For offline/sandbox)
// ==========================================

function getMockNearbyPlaces(lat, lng) {
  return [
    {
      id: "mock_place_1",
      name: "Heritage Sanctuary & Museum",
      address: "123 Culture Way, Old Quarter",
      location: { lat: lat + 0.005, lng: lng - 0.003 },
      types: ["museum", "tourist_attraction", "historical_landmark"],
      rating: 4.8,
      ratingCount: 1240,
      photos: []
    },
    {
      id: "mock_place_2",
      name: "Art & Calligraphy Center",
      address: "45 Crafts Lane, Artisan District",
      location: { lat: lat - 0.004, lng: lng + 0.006 },
      types: ["art_gallery", "tourist_attraction"],
      rating: 4.7,
      ratingCount: 512,
      photos: []
    },
    {
      id: "mock_place_3",
      name: "Sacred Temple of the Eternal Flame",
      address: "88 Pilgrim Path, Sacred Hills",
      location: { lat: lat + 0.008, lng: lng + 0.002 },
      types: ["place_of_worship", "historical_landmark", "tourist_attraction"],
      rating: 4.9,
      ratingCount: 3450,
      photos: []
    },
    {
      id: "mock_place_4",
      name: "Historic Spice & Textile Market",
      address: "10 Bazaar Square, Downtown",
      location: { lat: lat - 0.002, lng: lng - 0.005 },
      types: ["tourist_attraction", "shopping_mall"],
      rating: 4.5,
      ratingCount: 890,
      photos: []
    }
  ];
}

function getMockPlaceDetail(placeId) {
  return {
    id: placeId,
    name: "Heritage Sanctuary & Museum",
    address: "123 Culture Way, Old Quarter",
    summary: "A highly acclaimed local history and art museum that houses a rare collection of manuscripts, ceramics, and textiles mapping the heritage of the region across five centuries.",
    location: { lat: 35.0116 + 0.005, lng: 135.7681 - 0.003 },
    rating: 4.8,
    ratingCount: 1240,
    website: "https://example.org/heritage-museum",
    openingHours: [
      "Monday: 9:00 AM – 5:00 PM",
      "Tuesday: 9:00 AM – 5:00 PM",
      "Wednesday: 9:00 AM – 5:00 PM",
      "Thursday: 9:00 AM – 5:00 PM",
      "Friday: 9:00 AM – 8:00 PM",
      "Saturday: 9:00 AM – 5:00 PM",
      "Sunday: Closed"
    ],
    reviews: [
      {
        author: "Sarah Jenkins",
        rating: 5,
        text: "Incredible preservation work! The English audio guide was well written, and the architecture of the building itself is worth the entry fee. Plan for at least 2 hours.",
        time: "3 weeks ago"
      },
      {
        author: "Carlos Mendez",
        rating: 4,
        text: "Very beautiful gallery with live demonstrations of pottery on Friday afternoons. It can get a bit crowded on weekends, so early morning is best.",
        time: "1 month ago"
      }
    ]
  };
}
