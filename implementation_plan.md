# 🌍 WanderSoul — Destination Discovery & Cultural Experiences Platform

> **GenAI-powered micro app** that helps travelers discover destinations and engage with local culture in meaningful ways — built on GCP, powered by Gemini.

---

## Problem Statement

Build a GenAI-powered platform that helps travelers discover destinations and engage with local culture in meaningful ways. The solution must use Generative AI to:
- ✅ Recommend attractions & uncover hidden gems
- ✅ Generate immersive storytelling
- ✅ Promote heritage
- ✅ Suggest local events
- ✅ Connect visitors with authentic cultural experiences

## Evaluation Criteria

| Signal | How We Address It |
|---|---|
| **Code Quality** | Clean architecture, typed interfaces, JSDoc, modular components |
| **Security** | Server-side API keys, input sanitization, CSP headers, rate limiting |
| **Efficiency** | Edge caching, lazy loading, streaming responses, minimal bundle |
| **Testing** | Unit tests (Vitest), API integration tests, accessibility audits |
| **Accessibility** | WCAG 2.1 AA, semantic HTML, ARIA labels, keyboard navigation, color contrast |
| **Problem Statement Alignment** | Every feature maps directly to a challenge requirement |

---

## High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend — Vite + React"
        A[Landing / Search] --> B[Destination Explorer]
        B --> C[Cultural Storyteller]
        B --> D[Experience Feed]
        B --> E[Event Calendar]
        B --> F[Hidden Gems Map]
    end

    subgraph "Backend — Node.js on Cloud Run"
        G[API Gateway / Express]
        G --> H[Gemini Service]
        G --> I[Search Service]
        G --> J[Experience Aggregator]
        G --> K[Places Service]
    end

    subgraph "GCP Services"
        H --> L[Gemini 2.5 Flash API]
        H --> M[Gemini + Google Search Grounding]
        I --> N[Google Custom Search API]
        K --> O[Places API New]
        K --> P[Maps JavaScript API]
    end

    subgraph "External Data Sources"
        J --> Q[Reddit API / Grounded Search]
        J --> R[Airbnb via Grounded Search]
    end

    A --> G
    B --> G
    C --> G
    D --> G
    E --> G
    F --> G
```

---

## Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend** | Vite + React 19 | Fast dev server, optimized builds, modern React features |
| **Styling** | Vanilla CSS (custom properties) | Full control, no framework overhead, per your requirement |
| **Backend** | Node.js 22 + Express | Lightweight, fast cold starts on Cloud Run |
| **AI Engine** | Gemini 2.5 Flash (`@google/genai`) | Multimodal, grounding with Google Search, streaming |
| **Search** | Gemini Grounding + Google Custom Search API | Dual search: AI-grounded answers + direct web results |
| **Maps & Places** | Google Maps Platform (Places API New, Maps JS) | Cultural attractions, reviews, photos, geolocation |
| **External Data** | Gemini Grounding for Reddit/Airbnb content | No scraping needed — Gemini searches and synthesizes from these platforms |
| **Deployment** | Cloud Run (source deploy) | Serverless, auto-scaling, pay-per-use |
| **Secrets** | Google Cloud Secret Manager | Secure API key management |
| **CDN/Storage** | Cloud Storage + CDN | Static asset hosting with global edge caching |

---

## User Review Required

> [!IMPORTANT]
> **Reddit & Airbnb Data Access Strategy**: Rather than building scrapers (which violate ToS and require complex anti-bot infrastructure), I recommend using **Gemini's Google Search Grounding** to pull real-time data from these platforms. When a user asks for experiences in a destination, Gemini will search the web (including Reddit threads and Airbnb experience pages), synthesize the results, and return curated insights with source citations. This is the most reliable, legal, and maintainable approach for a hackathon.

> [!IMPORTANT]
> **Frontend Style**: You mentioned "modern and fluid without too much transparency." The design will use a **warm dark theme** with solid surfaces, rich gradients, vibrant accent colors, and smooth micro-animations — no glassmorphism or heavy blur effects. Think: rich earth tones + vibrant cultural accents on solid dark cards.

---

## Open Questions

> [!IMPORTANT]
> 1. **GCP Project**: Do you already have a GCP project with billing enabled? You'll need APIs enabled for: Gemini, Maps JavaScript, Places (New), Custom Search.
> 2. **Domain**: Will you use the default `*.run.app` URL or map a custom domain?
> 3. **Auth**: Should users be able to save favorites/itineraries? If so, do you want Firebase Auth or anonymous-only?
> 4. **Scope for hackathon**: Should I spec a full itinerary builder, or focus on the discovery + storytelling experience for the MVP?

---

## Proposed Changes

### Component 1: Project Scaffolding & Config

#### [NEW] Project root setup

```
wandersoul/
├── client/                    # Vite + React frontend
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/            # Static images, icons
│   │   ├── components/        # Reusable UI components
│   │   ├── hooks/             # Custom React hooks
│   │   ├── pages/             # Page-level components
│   │   ├── services/          # API client functions
│   │   ├── styles/            # Global CSS, design tokens
│   │   ├── utils/             # Helper functions
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── server/                    # Express backend
│   ├── src/
│   │   ├── routes/            # API route handlers
│   │   ├── services/          # Business logic (Gemini, Search, Places)
│   │   ├── middleware/        # Auth, rate limiting, error handling
│   │   ├── utils/             # Helpers, validators
│   │   └── index.js           # Express entry point
│   ├── tests/                 # API tests
│   ├── package.json
│   └── Dockerfile
├── .gcloudignore
├── .gitignore
├── README.md
└── cloudbuild.yaml            # CI/CD config
```

---

### Component 2: Backend — API Services

#### [NEW] `server/src/index.js` — Express Server

- Express app with CORS, helmet (CSP), rate limiting
- Proxy to Vite dev server in development
- Serves built frontend in production
- Health check endpoint at `/healthz`
- Port from `process.env.PORT` (Cloud Run requirement)

#### [NEW] `server/src/services/gemini.service.js` — Gemini AI Service

Core AI engine with these capabilities:

| Method | Purpose | Gemini Config |
|---|---|---|
| `discoverDestination(query)` | Main discovery — attractions, culture, history | Grounding with Google Search enabled |
| `generateStory(place, theme)` | Immersive cultural storytelling narrative | Creative temperature (0.9), long-form output |
| `findHiddenGems(destination)` | Off-the-beaten-path recommendations | Grounding enabled, search filter for blogs/forums |
| `suggestEvents(destination, dates)` | Local events, festivals, cultural happenings | Grounding enabled, date-aware search |
| `getExperiences(destination, source)` | Pull real experiences from Reddit/Airbnb | Grounding with site-specific search queries |
| `chatWithGuide(messages, destination)` | Conversational AI travel guide | Multi-turn conversation, system prompt as cultural expert |

**Key Implementation Details:**

```javascript
// Grounding with Google Search — how Reddit/Airbnb data flows in
const response = await client.models.generateContent({
  model: "gemini-2.5-flash",
  contents: `Find authentic cultural experiences in ${destination} 
             from real traveler reviews on reddit.com and airbnb.com/experiences. 
             Include specific names, descriptions, and why travelers loved them.`,
  config: {
    tools: [{ googleSearch: {} }],  // Enables grounding
    systemInstruction: `You are a cultural travel expert. Always cite your sources. 
                        Prioritize authentic, local experiences over tourist traps.`
  }
});
// Response includes grounding metadata with source URLs
```

#### [NEW] `server/src/services/search.service.js` — Google Search Service

- **Google Custom Search API** integration for direct web search results
- Configured with a Custom Search Engine (CSE) scoped to travel content
- Returns structured results: title, snippet, link, thumbnail
- Used when users want to browse raw search results (not AI-synthesized)

#### [NEW] `server/src/services/places.service.js` — Google Places Service

- **Places API (New)** for nearby cultural attractions
- Place types filter: `museum`, `art_gallery`, `tourist_attraction`, `historical_landmark`, `cultural_center`
- Place Details for reviews, photos, hours, ratings
- Place Photos API for high-quality attraction images
- Geocoding for destination → coordinates conversion

#### [NEW] `server/src/routes/` — API Routes

| Endpoint | Method | Description |
|---|---|---|
| `/api/discover` | POST | Main AI discovery endpoint — returns attractions, stories, gems |
| `/api/story` | POST | Generate immersive cultural story for a specific place |
| `/api/hidden-gems` | POST | Find hidden gems via AI + grounding |
| `/api/events` | POST | Discover local events and festivals |
| `/api/experiences` | POST | Aggregate experiences from Reddit, Airbnb via grounding |
| `/api/search` | GET | Direct Google Custom Search results |
| `/api/places/nearby` | GET | Google Places API — nearby cultural attractions |
| `/api/places/:id` | GET | Place details (reviews, photos, hours) |
| `/api/chat` | POST | Conversational AI guide (streaming via SSE) |
| `/healthz` | GET | Health check for Cloud Run |

#### [NEW] `server/src/middleware/` — Security & Performance

- **`rateLimiter.js`**: Express rate limiting (100 req/min per IP)
- **`security.js`**: Helmet for CSP headers, XSS protection, HSTS
- **`validator.js`**: Input sanitization using `express-validator`
- **`errorHandler.js`**: Global error handler with structured error responses

---

### Component 3: Frontend — Pages & Layout

#### Design System — No Transparency, Rich & Warm

```css
/* Core palette — warm, earthy, culturally rich */
:root {
  /* Surface colors — SOLID, no transparency */
  --surface-primary: #0F0F0F;        /* Near-black base */
  --surface-secondary: #1A1A1F;      /* Card backgrounds */
  --surface-tertiary: #252530;       /* Elevated surfaces */
  --surface-hover: #2E2E3A;          /* Hover states */

  /* Accent palette — vibrant cultural colors */
  --accent-primary: #E8A838;         /* Golden amber — primary CTA */
  --accent-secondary: #D4563A;       /* Terracotta — warmth */
  --accent-tertiary: #3A8FD4;        /* Ocean blue — links/info */
  --accent-success: #3AD4A0;         /* Jade green — ratings */

  /* Gradients — rich, directional */
  --gradient-hero: linear-gradient(135deg, #1A0F05 0%, #0F1A2E 50%, #0F0F0F 100%);
  --gradient-card: linear-gradient(180deg, #1E1E28 0%, #16161E 100%);
  --gradient-accent: linear-gradient(135deg, #E8A838 0%, #D4563A 100%);

  /* Text */
  --text-primary: #F5F0E8;           /* Warm white */
  --text-secondary: #A8A0A0;         /* Muted warm gray */
  --text-accent: #E8A838;            /* Golden highlights */

  /* Typography — Google Fonts */
  --font-display: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;

  /* Spacing, radius, shadows */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 20px;
  --shadow-card: 0 4px 24px rgba(0, 0, 0, 0.4);
  --shadow-elevated: 0 8px 40px rgba(0, 0, 0, 0.6);

  /* Animations */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --duration-fast: 150ms;
  --duration-normal: 300ms;
  --duration-slow: 500ms;
}
```

#### [NEW] Page: Landing / Search (`pages/Landing.jsx`)

**Hero Section:**
- Full-viewport hero with animated gradient background (no transparency)
- Large display heading: "Discover the Soul of Every Destination"
- Prominent search bar with destination autocomplete (Places Autocomplete API)
- Animated suggestion chips: "Kyoto temples", "Marrakech souks", "Oaxaca food culture"
- Subtle floating animation on decorative cultural pattern elements

**Features Grid (below fold):**
- 4 feature cards (solid backgrounds with gradient accents):
  1. 🏛️ Cultural Attractions — AI-powered discovery
  2. 📖 Immersive Stories — Heritage narratives
  3. 💎 Hidden Gems — Off-the-beaten-path finds
  4. 🎭 Local Events — Festivals & cultural happenings

#### [NEW] Page: Destination Explorer (`pages/Explorer.jsx`)

**Layout**: Three-column responsive layout

| Column | Content |
|---|---|
| **Left Panel** (collapsible) | Filter controls: category chips (Heritage, Food, Art, Nature, Festivals), date range for events, "AI Search" vs "Google Search" toggle |
| **Center Content** | Scrollable feed of discovery cards — each card shows an attraction/gem/experience with image, AI-generated description, rating, source badge (Reddit, Airbnb, Google) |
| **Right Panel** (collapsible) | Interactive map (Google Maps JS API) showing pinned locations, cultural density heatmap |

**Discovery Cards** — Solid surface cards with:
- Place photo (from Places API or AI-generated placeholder)
- Name, type badge (Hidden Gem / Heritage / Experience)
- AI-generated 2-line description
- Rating stars + review count
- Source badge (shows where the recommendation came from)
- "Read Story" and "Get Directions" action buttons
- Smooth slide-up animation on scroll entry

**AI vs Google Search Toggle:**
- **AI Search**: Sends query to Gemini with Google Search Grounding → returns synthesized, narrative results with citations
- **Google Search**: Sends query to Google Custom Search API → returns raw, ranked web results
- Both modes always visible, user can switch between them

#### [NEW] Page: Cultural Storyteller (`pages/Storyteller.jsx`)

**Immersive story view:**
- Full-width reading experience with generous typography
- AI-generated long-form narrative about a selected place/heritage site
- Parallax scroll with section transitions
- Embedded photos from Places API
- "Narration mode" toggle — story adapts to different themes:
  - 🏺 **Historical** — academic, detailed timeline
  - 🧚 **Mythological** — legends and folklore
  - 🍽️ **Culinary** — food culture and traditions
  - 🎨 **Artistic** — arts, crafts, and creative traditions
- Share button, save to favorites
- "Ask the Guide" floating chat button → opens conversational AI panel

#### [NEW] Page: Experience Feed (`pages/Experiences.jsx`)

**Real traveler experiences aggregated via Gemini Grounding:**

- Feed of experience cards sourced from Reddit and Airbnb
- Each card shows:
  - Experience title and description
  - Source platform badge (Reddit / Airbnb)
  - Original poster quote (from grounding search)
  - Relevance score / community rating
  - Link to original source
- Filter by source: All / Reddit / Airbnb
- Sort by: Relevance / Most Recent / Highest Rated
- "Load more" infinite scroll

#### [NEW] Page: Events & Festivals (`pages/Events.jsx`)

**Timeline/calendar view of cultural events:**
- Vertical timeline layout for upcoming events
- Each event card: name, date range, description, location pin
- Events sourced via Gemini Grounding (searches for festivals, cultural events, local happenings)
- Month/week selector
- Map view toggle showing event locations

#### [NEW] Component: Conversational AI Guide (`components/ChatGuide.jsx`)

**Slide-in chat panel:**
- Persistent bottom-right floating button
- Opens a slide-in panel (solid dark background)
- Multi-turn conversation with Gemini
- System prompt: cultural travel expert for the current destination
- Streaming responses (SSE from backend)
- Suggested question chips
- Can ask about history, food, customs, safety, transport, costs
- Markdown rendering for rich responses

---

### Component 4: Frontend — Reusable Components

| Component | Description |
|---|---|
| `SearchBar` | Autocomplete search with Places API integration, animated expand |
| `DiscoveryCard` | Versatile card for attractions, gems, experiences (solid surface) |
| `StoryRenderer` | Long-form markdown/rich text renderer with parallax sections |
| `MapView` | Google Maps embed with custom markers, cultural category filters |
| `EventTimeline` | Vertical timeline with animated entry transitions |
| `SourceBadge` | Small badge indicating data source (Reddit, Airbnb, Google, AI) |
| `CategoryChips` | Animated filter chips (Heritage, Food, Art, Nature, etc.) |
| `RatingStars` | Star rating display with review count |
| `LoadingSkeletons` | Shimmer loading states for all card types |
| `ErrorBoundary` | Graceful error handling with retry buttons |
| `ChatMessage` | Chat bubble with markdown support, source citations |
| `Navbar` | Responsive nav with destination breadcrumb, search shortcut |

---

### Component 5: Deployment — GCP Cloud Run

#### [NEW] `server/Dockerfile`

```dockerfile
# Multi-stage build
FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS server
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --production
COPY server/ ./
COPY --from=client-build /app/client/dist ./public
EXPOSE 8080
CMD ["node", "src/index.js"]
```

#### [NEW] `cloudbuild.yaml` — CI/CD Pipeline

```yaml
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-t', 'gcr.io/$PROJECT_ID/wandersoul', '.']
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', 'gcr.io/$PROJECT_ID/wandersoul']
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    args: ['gcloud', 'run', 'deploy', 'wandersoul', 
           '--image', 'gcr.io/$PROJECT_ID/wandersoul',
           '--region', 'asia-south1',
           '--allow-unauthenticated',
           '--memory', '512Mi',
           '--cpu', '1',
           '--min-instances', '0',
           '--max-instances', '10']
```

#### Deployment Commands (Quick Deploy)

```bash
# Option 1: Source-based deploy (simplest, no Dockerfile needed)
gcloud run deploy wandersoul --source . --region asia-south1 --allow-unauthenticated

# Option 2: Docker-based deploy (production)
gcloud builds submit --config cloudbuild.yaml
```

#### Environment Variables (via Secret Manager)

| Variable | Source |
|---|---|
| `GEMINI_API_KEY` | Secret Manager |
| `GOOGLE_MAPS_API_KEY` | Secret Manager |
| `GOOGLE_CSE_ID` | Secret Manager (Custom Search Engine ID) |
| `GOOGLE_CSE_API_KEY` | Secret Manager |
| `PORT` | Cloud Run (auto-set to 8080) |
| `NODE_ENV` | `production` |

---

## Data Flow — How Reddit & Airbnb Content Works

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant BE as Backend (Cloud Run)
    participant G as Gemini API
    participant GS as Google Search (Grounding)
    participant R as Reddit.com
    participant AB as Airbnb.com

    U->>FE: "Show me cultural experiences in Jaipur"
    FE->>BE: POST /api/experiences { destination: "Jaipur", sources: ["reddit", "airbnb"] }
    BE->>G: generateContent with Google Search Grounding
    Note over BE,G: Prompt: "Find authentic cultural experiences<br/>in Jaipur from reddit.com/r/travel,<br/>reddit.com/r/IncredibleIndia, and<br/>airbnb.com/experiences"
    G->>GS: Grounded search queries
    GS->>R: Fetches Reddit threads
    GS->>AB: Fetches Airbnb experience pages
    GS-->>G: Search results with snippets
    G-->>BE: Synthesized response + grounding metadata (source URLs)
    BE-->>FE: Structured experiences with citations
    FE-->>U: Experience cards with source badges and links
```

> [!TIP]
> This approach is **legally clean** (Google Search does the crawling, not us), **zero maintenance** (no scrapers to maintain), and **always up-to-date** (real-time search results). The grounding metadata includes the actual URLs, so users can click through to the original Reddit post or Airbnb listing.

---

## Key UX Interactions & Micro-Animations

| Interaction | Animation |
|---|---|
| Search bar focus | Expands width smoothly, chips slide up |
| Card hover | Subtle lift (translateY -4px), shadow deepens |
| Card entry on scroll | Slide up + fade in (staggered by 50ms per card) |
| Tab/category switch | Content crossfade with slide direction |
| Story scroll | Parallax image sections, text fades in on scroll |
| Chat open | Slide in from right with spring easing |
| AI response streaming | Character-by-character typing effect |
| Source badge | Subtle pulse animation on first appearance |
| Map marker click | Bouncing pin, info window slide up |
| Loading states | Shimmer skeleton screens (no spinners) |
| Page transitions | Smooth crossfade between pages |

---

## Accessibility Plan (WCAG 2.1 AA)

- Semantic HTML5 (`<main>`, `<nav>`, `<article>`, `<section>`, `<aside>`)
- All interactive elements have unique, descriptive `id` attributes
- ARIA labels on icons, badges, map controls
- Keyboard navigation: Tab order, Enter/Space activation, Escape to close modals
- Color contrast ratio ≥ 4.5:1 for text, ≥ 3:1 for large text
- Focus-visible styles on all interactive elements
- Skip-to-content link
- Alt text on all images (AI-generated descriptions for dynamic images)
- Reduced motion: `prefers-reduced-motion` media query disables animations
- Screen reader announcements for dynamic content updates (ARIA live regions)

---

## Security Measures

| Measure | Implementation |
|---|---|
| API Key Protection | All API keys server-side only, never exposed to client |
| Secret Manager | GCP Secret Manager for all sensitive config |
| Input Sanitization | `express-validator` + DOMPurify for user inputs |
| Rate Limiting | `express-rate-limit` — 100 req/min per IP |
| CORS | Whitelist only the frontend origin |
| CSP Headers | Helmet.js with strict Content Security Policy |
| HTTPS | Enforced by Cloud Run (auto TLS) |
| XSS Prevention | React's built-in escaping + CSP |

---

## Verification Plan

### Automated Tests
```bash
# Backend API tests
cd server && npm test

# Frontend component tests  
cd client && npm test

# Accessibility audit
npx lighthouse http://localhost:5173 --only-categories=accessibility

# Security headers check
npx helmet-csp-check http://localhost:8080
```

### Manual Verification
- Test all 5 challenge requirements are addressed (attractions, storytelling, heritage, events, experiences)
- Verify Reddit/Airbnb content appears with proper source attribution
- Test AI Search vs Google Search toggle produces different result types
- Test conversational AI guide with multi-turn conversation
- Test responsive layout on mobile/tablet/desktop
- Verify no API keys are exposed in client bundle
- Deploy to Cloud Run and test production URL
- Run Lighthouse audit: target ≥ 90 for Performance, Accessibility, Best Practices

---

## Implementation Timeline (Hackathon Sprint)

| Phase | Duration | Deliverable |
|---|---|---|
| 1. Scaffold + Backend APIs | 2-3 hrs | Express server, Gemini service, all API routes |
| 2. Frontend Shell + Design System | 1-2 hrs | Vite + React setup, CSS tokens, layout, nav |
| 3. Landing + Search | 1 hr | Hero, search bar with autocomplete |
| 4. Destination Explorer | 2-3 hrs | Discovery cards, map, AI/Google search toggle |
| 5. Cultural Storyteller | 1-2 hrs | Story generation, reading view, theme toggle |
| 6. Experiences + Events | 1-2 hrs | Reddit/Airbnb feed, event timeline |
| 7. Chat Guide | 1 hr | Conversational AI panel with streaming |
| 8. Polish + Testing | 1-2 hrs | Animations, accessibility, security audit |
| 9. Deploy to Cloud Run | 30 min | Production deployment, final verification |

**Total: ~12-16 hours of focused development**
