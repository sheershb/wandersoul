import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { cacheService } from './cache.service.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

let cachedAi = null;
let cachedAiKey = null;

function getAiClient() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (cachedAi && cachedAiKey === key) return cachedAi;
  try {
    cachedAi = new GoogleGenAI({ apiKey: key });
    cachedAiKey = key;
    return cachedAi;
  } catch (error) {
    console.error('[Gemini Service]: Failed to initialize GoogleGenAI client:', error);
    return null;
  }
}

/**
 * Ensures Gemini client is initialized or throws an error.
 */
function ensureClient() {
  if (!getAiClient()) {
    // If no key, we will simulate a mock response so the app can be fully previewed and tested without keys.
    console.warn('[Gemini Service]: API client is not configured. Returning fallback mock data.');
    return false;
  }
  return true;
}

/**
 * Extracts JSON from a text response that may contain markdown code fences.
 */
function extractJSON(text) {
  // Try direct parse first
  try {
    return JSON.parse(text);
  } catch (e) {
    // Remove markdown code fences if present
    const cleaned = text.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
    return JSON.parse(cleaned);
  }
}

export const geminiService = {
  /**
   * Discover a destination: highlights, culture overview, attractions, and hidden gems.
   * @param {string} destination 
   */
  async discoverDestination(destination) {
    const query = destination.toLowerCase().trim();
    const cacheKey = `discover:${query}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!ensureClient()) {
      return getMockDiscovery(destination);
    }

    const prompt = `
      Provide a comprehensive cultural and historical travel discovery guide for "${destination}".
      Include a summary of the location's cultural significance, a list of main cultural attractions (like museums, temples, markets, heritage sites), and a list of local hidden gems (off-the-beaten-path cultural experiences).

      You MUST respond with valid JSON only (no markdown fences, no extra text). Use this exact schema:
      {
        "summary": "A rich, engaging 2-3 sentence cultural and historical overview of the destination.",
        "cultureTips": ["tip1", "tip2", "tip3"],
        "attractions": [
          {
            "name": "Name of attraction",
            "type": "e.g., Heritage Site, Art Museum, Sacred Space, Traditional Market",
            "description": "Brief description of its cultural significance.",
            "highlight": "A key detail or must-see highlight of this place.",
            "recommendedTime": "e.g., Morning, 2-3 hours"
          }
        ],
        "hiddenGems": [
          {
            "name": "Name of hidden gem",
            "description": "Why it is a hidden gem and what makes it authentic.",
            "howToExperience": "Tips on visiting or experiencing it."
          }
        ]
      }
      Return 5 attractions and 3-4 hidden gems.
    `;

    try {
      const response = await getAiClient().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }], // Use Search Grounding to ensure recommendations are real and up-to-date
        }
      });

      const parsedData = extractJSON(response.text);
      
      // Inject citations if available in grounding metadata
      const citations = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => ({
        title: chunk.web?.title || 'Web Search Source',
        url: chunk.web?.uri
      })).filter(c => c.url) || [];

      const result = {
        ...parsedData,
        citations,
        source: 'AI (with Google Search Grounding)'
      };
      cacheService.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Gemini Service] Error in discoverDestination:', error);
      return getMockDiscovery(destination);
    }
  },

  /**
   * Generate an immersive story about a specific site or culture
   * @param {string} destination 
   * @param {string} place 
   * @param {string} theme ('historical', 'mythological', 'culinary', 'artistic')
   */
  async generateStory(destination, place, theme = 'historical') {
    const d = destination.toLowerCase().trim();
    const p = place.toLowerCase().trim();
    const cacheKey = `story:${d}:${p}:${theme}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!ensureClient()) {
      return getMockStory(destination, place, theme);
    }

    const themeInstructions = {
      historical: 'Focus on history, architecture, epochs, and the legacy of the site through time. Treat it like a journey into the past.',
      mythological: 'Focus on local legends, mythology, folklore, and spiritual meanings associated with this place.',
      culinary: 'Focus on food traditions, recipes, local ingredients, eating rituals, and spice history associated with this area/site.',
      artistic: 'Focus on traditional crafts, music, dance, architecture styles, and local artists who shaped this cultural site.'
    };

    const prompt = `
      Write an immersive, beautifully descriptive storytelling narrative about "${place}" in "${destination}".
      Theme: ${theme.toUpperCase()} - ${themeInstructions[theme] || ''}
      
      Format the output using clean Markdown.
      Use subheadings, lists, and quotes. Make it feel like a rich, premium travel editorial or journal.
      Limit the story to about 400-600 words. Start with a poetic introduction hook.
    `;

    try {
      const response = await getAiClient().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: 'You are a master cultural storyteller and heritage writer. You write with deep respect for local cultures, using evocative language, historical facts, and vivid sensory details.',
          temperature: 0.85
        }
      });

      const result = {
        place,
        theme,
        story: response.text,
        source: 'WanderSoul Cultural Storyteller'
      };
      cacheService.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Gemini Service] Error in generateStory:', error);
      return getMockStory(destination, place, theme);
    }
  },

  /**
   * Find experiences using Reddit and Airbnb grounding
   * @param {string} destination 
   */
  async getExperiences(destination) {
    const query = destination.toLowerCase().trim();
    const cacheKey = `experiences:${query}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!ensureClient()) {
      return getMockExperiences(destination);
    }

    const prompt = `
      Discover authentic cultural activities, hidden workshops, food trails, and travel tips for "${destination}".
      You MUST gather suggestions from real traveler threads and reviews on reddit.com (such as r/travel, r/solotravel, or regional subreddits) and Airbnb experiences (airbnb.com/experiences).

      You MUST respond with valid JSON only (no markdown fences, no extra text). Return a JSON array of experiences using this exact schema:
      [
        {
          "title": "The name of the experience",
          "description": "What the experience is and what makes it authentic.",
          "platform": "Reddit or Airbnb",
          "quote": "A direct-sounding excerpt or summary of what travelers loved about it.",
          "url": "The specific page url, post, or general search path",
          "rating": 4.5
        }
      ]
    `;

    try {
      const response = await getAiClient().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }], // Enable grounding to scrape Reddit / Airbnb discussions
        }
      });

      const result = extractJSON(response.text);
      cacheService.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Gemini Service] Error in getExperiences:', error);
      return getMockExperiences(destination);
    }
  },

  /**
   * Suggest events and festivals happening in the destination
   * @param {string} destination 
   */
  async suggestEvents(destination) {
    const query = destination.toLowerCase().trim();
    const cacheKey = `events:${query}`;
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    if (!ensureClient()) {
      return getMockEvents(destination);
    }

    const prompt = `
      Find major upcoming and recurring annual cultural festivals, art exhibitions, religious events, and seasonal celebrations in "${destination}".

      You MUST respond with valid JSON only (no markdown fences, no extra text). Return a JSON array of events using this exact schema:
      [
        {
          "name": "Name of the event",
          "date": "Month/Dates or exact date (e.g. October, or March 15-18)",
          "description": "What happens during this festival and why it is culturally significant.",
          "category": "e.g., Festival, Religious, Culinary, Art, Music",
          "location": "Where it takes place in the destination."
        }
      ]
    `;

    try {
      const response = await getAiClient().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }], // Grounding for up-to-date dates & info
        }
      });

      const result = extractJSON(response.text);
      cacheService.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Gemini Service] Error in suggestEvents:', error);
      return getMockEvents(destination);
    }
  },

  /**
   * Stream a chat response for the travel guide assistant
   * @param {Array} messages - Chat history
   * @param {string} destination - Current destination context
   * @param {res} res - Express response object for SSE streaming
   */
  async chatWithGuideStream(messages, destination, res) {
    const systemInstruction = `
      You are WanderSoul's AI Cultural Guide, a friendly, extremely knowledgeable local guide for "${destination}".
      You focus on:
      1. Explaining the deep cultural "why" behind local sights, customs, and behaviors.
      2. Suggesting respectful behavior (cultural etiquette).
      3. Revealing historical context and culinary traditions.
      4. Keeping answers engaging and formatting with Markdown (bold, lists).
      Keep your responses relatively brief (under 200 words) to feel like a chat message.
    `;

    if (!getAiClient()) {
      // Stream mock response
      sendMockChatStream(messages, destination, res);
      return;
    }

    try {
      // Map message history to format required by GoogleGenAI
      // Gemini expects format { role: 'user' | 'model', parts: [{ text: '...' }] }
      const geminiMessages = messages.map(msg => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      }));

      // Initialize the streaming API call
      const stream = await getAiClient().models.generateContentStream({
        model: 'gemini-2.5-flash',
        contents: geminiMessages,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      console.error('[Gemini Service] Error in chatWithGuideStream:', error);
      res.write(`data: ${JSON.stringify({ error: 'Failed to generate response. Please try again.' })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
};

// ==========================================
// MOCK DATA FALLBACKS (For offline/sandbox)
// ==========================================

function getMockDiscovery(destination) {
  const name = destination || 'Kyoto';
  return {
    summary: `Welcome to ${name}, a place where centuries-old traditions blend with modern life. Renowned for its stunning temples, historic districts, and vibrant culinary scene, it represents the cultural heartland of its region, offering visitors a window into timeless arts, architecture, and spiritual practices.`,
    cultureTips: [
      "Remove your shoes when entering temples, traditional homes, and ryokans.",
      "Bow slightly as a sign of respect when greeting someone.",
      "Avoid eating or drinking while walking; enjoy your street food near the stall where purchased."
    ],
    attractions: [
      {
        name: "Grand Historic Temple Complex",
        type: "Heritage Site & Sacred Space",
        description: "An awe-inspiring sanctuary famous for its grand timber structure, immaculate gardens, and scenic overlook of the valley.",
        highlight: "The main veranda constructed entirely without nails, projecting over the hillside.",
        recommendedTime: "Early Morning, 2 hours"
      },
      {
        name: "Old Quarter Preservation District",
        type: "Heritage District",
        description: "Walk along narrow cobbled lanes lined with preserved traditional wooden merchant homes and exclusive tea houses.",
        highlight: "Catching a glimpse of traditional artists and musicians heading to evening appointments.",
        recommendedTime: "Late Afternoon, 3 hours"
      },
      {
        name: "Central Gastronomy Alley",
        type: "Traditional Market",
        description: "A bustling, narrow food market stretching several blocks, packed with hundreds of vendors selling local delicacies and kitchenwares.",
        highlight: "Sampling freshly skewered local seafood and regional pickles.",
        recommendedTime: "Lunchtime, 1.5 hours"
      },
      {
        name: "Zen Garden of Reflection",
        type: "Sacred Space & Garden",
        description: "A world-famous dry landscape garden consisting of raked gravel and meticulously placed rock formations designed for meditation.",
        highlight: "Sitting on the temple veranda and contemplating the arrangement of the fifteen stones.",
        recommendedTime: "Morning, 1 hour"
      },
      {
        name: "Museum of Traditional Arts & Crafts",
        type: "Art Museum",
        description: "Exhibiting generations of local craftsmanship, from textiles and lacquerware to pottery and metal forging.",
        highlight: "Live demonstrations by master craftsmen on weekends.",
        recommendedTime: "Afternoon, 2 hours"
      }
    ],
    hiddenGems: [
      {
        name: "The Bamboo Forest Sanctuary",
        description: "Tucked behind a residential area, this quiet bamboo path has only a fraction of the tourists compared to major sites, preserving a peaceful rustling soundscape.",
        howToExperience: "Rent a bicycle from the train station and arrive around 7:30 AM."
      },
      {
        name: "Mountain Tea House Path",
        description: "A family-run tea estate dating back four generations. It offers private tea whisking workshops and tasting overlooking terraced tea fields.",
        howToExperience: "Requires reservation 48 hours in advance; accessible by local bus line 12."
      },
      {
        name: "Local Indigo Dyeing Atelier",
        description: "A small studio run by a local family using natural fermentation vats to dye textiles in rich traditional blue shades.",
        howToExperience: "Book a 1-hour hands-on scarf dyeing workshop directly with the family."
      }
    ],
    citations: [
      { title: "Local Heritage Preservation Association", url: "https://example.com/heritage" },
      { title: "WanderSoul Insider Travel Guides", url: "https://example.com/insider-guides" }
    ],
    source: 'WanderSoul Simulator (No API Key Configured)'
  };
}

function getMockStory(destination, place, theme) {
  let content = '';
  if (theme === 'historical') {
    content = `### The Stone Echoes of ${place}

The first thing that strikes you about **${place}** in ${destination} is the sheer, overwhelming weight of time. Every stone, weathered by centuries of rain, wind, and the footprints of millions of travelers, has a story to whisper.

Constructed during the height of the golden age, this architectural marvel served as the spiritual and administrative heart of the dynasty. Master builders utilized regional techniques that allowed the towering structures to withstand earthquakes and weather, remaining today as a testament to ancient structural ingenuity.

As the sun sets, casting long amber shadows across the courtyard, you can almost hear the soft rustle of silken robes and the distant toll of bronze bells. It is a portal into a bygone era, preserving the memory of a culture that valued harmony between human creations and the natural landscape.`;
  } else if (theme === 'culinary') {
    content = `### A Symphony of Spices: The Flavors of ${place}

To truly understand **${place}**, one must taste it. The culinary heritage of ${destination} is cooked directly into the hearths of the small kitchens surrounding this historic landmark.

Here, recipes are treated as family heirlooms, passed down through whispers and hands-on guidance. The signature dish, local to this specific quarter, relies on a delicate balance of three key elements: freshly ground local seeds, cold-pressed nut oil, and wild mountain herbs harvested at dawn.

When you sit down to eat, you are not just consuming food; you are participating in a communal ritual that has bound this community together for over four hundred years. Each bite tells a story of trade routes, seasonal migrations, and local resilience.`;
  } else if (theme === 'mythological') {
    content = `### Guardians of the Valley: The Legends of ${place}

According to local lore, **${place}** was not built by human hands alone. The legends of ${destination} tell of a great celestial guardian who descended upon this valley, striking the earth with a staff to summon fresh water springs and create a safe haven for the people.

Every carving along the temple walls depicts these mystical events—serpents twisting around columns, lotus flowers blooming from stone, and deities watching over the horizons. 

Even today, locals leave small offerings of wildflowers and incense at the base of the ancient banyan tree in the center of the courtyard, keeping alive a contract of mutual respect between the spiritual guardians and the living.`;
  } else {
    content = `### Colors of the Soul: The Artisans of ${place}

In the winding alleys surrounding **${place}**, the rhythmic tap-tap of copper hammers and the soft hum of weaving looms create the soundtrack of daily life.

${destination}'s artistic soul is kept alive here by a tight-knit guild of master craftspeople. These artisans continue to work with materials sourced entirely from the local hills—red clay, mineral pigments, and organic fibers. 

Each finished piece, whether a hand-painted vase or a woven tapestry, contains subtle patterns that denote the maker's lineage, preserving an unwritten language of artistic symbols that date back to ancient times.`;
  }

  return {
    place,
    theme,
    story: content,
    source: 'WanderSoul Simulator (No API Key Configured)'
  };
}

function getMockExperiences(destination) {
  const name = destination || 'Kyoto';
  return [
    {
      title: "Private Tea Ceremony with a 3rd Generation Master",
      description: "Step inside a 150-year-old wooden house and learn the intricate choreography of preparing stone-ground green tea. The host explains the Zen philosophy behind each gesture.",
      platform: "Airbnb",
      quote: "Absolutely magical. The host spoke beautiful English and made us feel so welcome. It wasn't just about drinking tea; it was a meditation on mindfulness.",
      url: "https://airbnb.com/experiences/mock-tea-ceremony",
      rating: 4.9
    },
    {
      title: "Nighttime Photography Walk in Gion & Pontocho",
      description: "Explore the atmospheric lantern-lit backstreets with a local professional photographer who guides you to quiet, photogenic spots while sharing tales of old geisha culture.",
      platform: "Reddit",
      quote: "Highly recommend doing this on your first night! The guide took us to alleys we never would have found on our own. Got some of the best photos of my life. Worth every penny.",
      url: "https://reddit.com/r/travel/comments/mock-gion-photo",
      rating: 4.8
    },
    {
      title: "Traditional Pottery Workshop in an Artisan District",
      description: "Throw clay on a kick-wheel and shape your own cup or vase under the guidance of a master potter. Your piece is glazed and shipped to your home after firing.",
      platform: "Airbnb",
      quote: "It was so therapeutic. The workshop was small and intimate, and the master potter had so much patience. A highlight of our trip to Kyoto!",
      url: "https://airbnb.com/experiences/mock-pottery",
      rating: 4.95
    },
    {
      title: "Exploring the Local Nishiki Street Food Crawl",
      description: "A food tour of the historic market tasting local treats like octopus skewers, sweet soy dango, soy milk donuts, and pickled seasonal vegetables.",
      platform: "Reddit",
      quote: "Pro tip from r/solotravel: Don't buy a tour for Nishiki! Just walk through it yourself. Start at the temple end, grab the small skewers, and respect the signages. The sesame dango is a must!",
      url: "https://reddit.com/r/solotravel/comments/mock-nishiki-market",
      rating: 4.6
    }
  ];
}

function getMockEvents(destination) {
  const name = destination || 'Kyoto';
  return [
    {
      name: "The Gion Summer Lantern Festival",
      date: "July 1 - 31",
      description: "One of the country's most famous festivals, featuring massive wooden floats decorated with beautiful tapestries parading through the historic district to purify the city.",
      category: "Festival",
      location: "Gion District & Yasaka Shrine"
    },
    {
      name: "Spring Cherry Blossom Illuminations",
      date: "Late March - Early April",
      description: "Centuries-old parks and castle grounds are illuminated by thousands of soft lanterns at night, casting reflection of cherry blossoms onto surrounding castle moats.",
      category: "Art & Nature",
      location: "Maruyama Park & Nijo Castle"
    },
    {
      name: "Autumn Moon Viewing Concert",
      date: "Mid-September (Harvest Moon)",
      description: "A classical music performance featuring traditional bamboo flutes (shakuhachi) and harps (koto) held on the temple's floating deck under the full harvest moon.",
      category: "Music",
      location: "Daikaku-ji Temple Temple Pond"
    },
    {
      name: "Traditional Hand-crafted Lantern Float",
      date: "August 16",
      description: "A spectacular ceremony marking the end of the ancestor remembrance period, where thousands of floating lanterns carrying prayers are released into the local river.",
      category: "Religious & Festival",
      location: "Katsura and Uji Rivers"
    }
  ];
}

function sendMockChatStream(messages, destination, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const name = destination || 'Kyoto';
  const textChunks = [
    `Hello! I am your **WanderSoul Cultural Guide** for **${name}**.\n\n`,
    `Since I am running in local simulation mode (without an active Gemini API Key), `,
    `I can tell you that ${name} is deeply celebrated for its rich heritage.\n\n`,
    `Here is a quick local tip: \n`,
    `- **Etiquette**: When visiting religious sites, always keep your voice down and walk on the sides of path, leaving the middle for the deities.\n`,
    `- **Must Try Food**: Try the local seasonal dishes, as they reflect the community's connection to the current micro-season.\n\n`,
    `What specific area of our local history or traditions would you like to explore next?`
  ];

  let chunkIdx = 0;
  const interval = setInterval(() => {
    if (chunkIdx < textChunks.length) {
      res.write(`data: ${JSON.stringify({ text: textChunks[chunkIdx] })}\n\n`);
      chunkIdx++;
    } else {
      res.write('data: [DONE]\n\n');
      res.end();
      clearInterval(interval);
    }
  }, 150);
}
