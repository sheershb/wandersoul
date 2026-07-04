import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { cacheService } from './cache.service.js';

dotenv.config();

const getCseKey = () => process.env.GOOGLE_CSE_API_KEY;
const getCseId = () => process.env.GOOGLE_CSE_ID;

let cachedAi = null;
let cachedAiKey = null;

const getAiClient = () => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (cachedAi && cachedAiKey === key) return cachedAi;
  try {
    cachedAi = new GoogleGenAI({ apiKey: key });
    cachedAiKey = key;
    return cachedAi;
  } catch (e) {
    console.error('[Search Service]: Failed to init Gemini client for search fallback:', e);
    return null;
  }
};

export const searchService = {
  /**
   * Run a search query using Google Custom Search JSON API,
   * with fallback to Gemini Google Search Grounding.
   * @param {string} query 
   */
  async webSearch(query) {
    const q = query.toLowerCase().trim();
    const cacheKey = `websearch:${q}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await this._runWebSearch(query);
    cacheService.set(cacheKey, result);
    return result;
  },

  async _runWebSearch(query) {
    // Strategy 1: Use Google Custom Search API if credentials exist
    if (getCseKey() && getCseId()) {
      try {
        const url = `https://customsearch.googleapis.com/customsearch/v1?key=${getCseKey()}&cx=${getCseId()}&q=${encodeURIComponent(query + ' travel culture guide')}`;
        const response = await fetch(url);
        
        if (!response.ok) {
          throw new Error(`Google Custom Search API returned HTTP ${response.status}`);
        }

        const data = await response.json();
        
        return (data.items || []).map(item => ({
          title: item.title,
          url: item.link,
          snippet: item.snippet,
          thumbnail: item.pagemap?.cse_thumbnail?.[0]?.src || null
        }));
      } catch (error) {
        console.error('[Search Service]: CSE search error, falling back to Gemini grounding:', error);
        // Fall through to Gemini grounding
      }
    }

    // Strategy 2: Use Gemini with Google Search Grounding
    const ai = getAiClient();
    if (ai) {
      try {
        console.log('[Search Service]: Using Gemini Google Search Grounding for query:', query);
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Search the web for travel and cultural information about "${query}". 
Find the most relevant, vibrant, and interesting results about:
- Top cultural attractions, heritage sites, and landmarks
- Local food, cuisine, and restaurant recommendations  
- Travel tips, itineraries, and practical visitor guides
- Festivals, events, and cultural experiences
- Hidden gems and off-the-beaten-path suggestions

Return ONLY a valid JSON array (no markdown fences) of 6-8 results. Each result must have:
- "title": A descriptive, engaging title
- "url": The actual source URL from your search results
- "snippet": A 2-3 sentence informative summary of what the page offers
- "source": The domain name (e.g., "lonelyplanet.com", "tripadvisor.com")

Prioritize results from reputable travel sites like Lonely Planet, TripAdvisor, Culture Trip, Atlas Obscura, National Geographic, local tourism boards, and travel blogs.`,
          config: {
            tools: [{ googleSearch: {} }],
          }
        });

        const text = response.text;
        
        // Extract grounding source URLs from metadata
        const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const groundingSources = groundingChunks
          .filter(chunk => chunk.web?.uri)
          .map(chunk => ({
            title: chunk.web?.title || 'Travel Resource',
            url: chunk.web?.uri,
            snippet: '',
            source: new URL(chunk.web.uri).hostname.replace('www.', '')
          }));

        // Try to parse Gemini's JSON response
        let geminiResults = [];
        try {
          const cleaned = text.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
          geminiResults = JSON.parse(cleaned);
        } catch (parseErr) {
          console.warn('[Search Service]: Could not parse Gemini JSON, using grounding sources directly');
        }

        // Merge: prefer Gemini's structured results, supplement with grounding sources
        if (geminiResults.length > 0) {
          return geminiResults.map(r => ({
            title: r.title || 'Travel Guide',
            url: r.url || '#',
            snippet: r.snippet || '',
            source: r.source || 'web',
            thumbnail: r.thumbnail || null
          }));
        }

        // If JSON parse failed, use grounding sources
        if (groundingSources.length > 0) {
          return groundingSources;
        }

        // Last resort: create results from the text response
        return [{
          title: `Cultural Travel Guide: ${query}`,
          url: `https://www.google.com/search?q=${encodeURIComponent(query + ' travel culture guide')}`,
          snippet: text.substring(0, 300),
          source: 'Google Search'
        }];
      } catch (error) {
        console.error('[Search Service]: Gemini grounding search error:', error);
      }
    }

    // Strategy 3: Final fallback - return curated Google search URLs
    console.warn('[Search Service]: No search APIs available. Returning Google redirect results.');
    return getGoogleRedirectResults(query);
  },

  /**
   * Search for an image URL on Google Custom Search Engine
   * @param {string} query 
   */
  async searchImage(query) {
    const q = query.toLowerCase().trim();
    const cacheKey = `image:${q}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (getCseKey() && getCseId()) {
      try {
        const url = `https://customsearch.googleapis.com/customsearch/v1?key=${getCseKey()}&cx=${getCseId()}&q=${encodeURIComponent(query)}&searchType=image&num=1`;
        const response = await fetch(url);
        
        if (response.ok) {
          const data = await response.json();
          const imgUrl = data.items?.[0]?.link;
          if (imgUrl) {
            cacheService.set(cacheKey, imgUrl);
            return imgUrl;
          }
        }
      } catch (error) {
        console.error('[Search Service]: Image search error:', error);
      }
    }
    return null;
  }
};

/**
 * Returns Google search redirect URLs so results are always clickable and relevant.
 */
function getGoogleRedirectResults(query) {
  const encodedQuery = encodeURIComponent(query);
  return [
    {
      title: `${query} — Top Cultural Attractions & Heritage Sites`,
      url: `https://www.google.com/search?q=${encodedQuery}+cultural+attractions+heritage+sites`,
      snippet: `Discover the most significant cultural landmarks, ancient temples, museums, and UNESCO World Heritage sites in ${query}. Explore centuries of history and architectural marvels.`,
      source: 'Google Search'
    },
    {
      title: `${query} — Best Local Food & Culinary Experiences`,
      url: `https://www.google.com/search?q=${encodedQuery}+best+local+food+restaurants+culinary+experiences`,
      snippet: `Taste the authentic flavors of ${query} — from street food stalls to fine dining. Discover local recipes, food markets, and cooking classes that define the region's cuisine.`,
      source: 'Google Search'
    },
    {
      title: `${query} — Hidden Gems & Off-the-Beaten-Path Secrets`,
      url: `https://www.google.com/search?q=${encodedQuery}+hidden+gems+off+beaten+path+secrets+reddit`,
      snippet: `Go beyond the tourist trail in ${query}. Find quiet neighborhoods, local artisan workshops, and secret viewpoints recommended by seasoned travelers on Reddit and travel forums.`,
      source: 'Google Search'
    },
    {
      title: `${query} — Festivals, Events & Cultural Celebrations`,
      url: `https://www.google.com/search?q=${encodedQuery}+festivals+events+cultural+celebrations+2026`,
      snippet: `Plan your visit around ${query}'s most vibrant festivals and cultural events. From religious ceremonies to art exhibitions, music festivals, and seasonal celebrations.`,
      source: 'Google Search'
    },
    {
      title: `${query} — Travel Tips, Itineraries & Practical Guide`,
      url: `https://www.google.com/search?q=${encodedQuery}+travel+tips+itinerary+guide+lonely+planet`,
      snippet: `Everything you need to plan your trip to ${query}: visa info, best time to visit, transportation, budget tips, and day-by-day itinerary suggestions from top travel sites.`,
      source: 'Google Search'
    },
    {
      title: `${query} — Traveler Reviews & Experiences on TripAdvisor`,
      url: `https://www.tripadvisor.com/Search?q=${encodedQuery}`,
      snippet: `Read verified traveler reviews, see photos, and find the highest-rated experiences in ${query}. Real recommendations from real travelers who've been there.`,
      source: 'TripAdvisor'
    }
  ];
}
