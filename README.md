# 🌍 WanderSoul — Destination Discovery & Cultural Experiences Platform

WanderSoul is a GenAI-powered platform designed to help travelers discover destinations and engage with local culture. It leverages Gemini's reasoning and Google Search Grounding to find local attractions, suggest events, generate rich storytelling, and pull authentic reviews from Reddit and Airbnb without scrapers.

---

## 🏗 Technology Stack

- **Frontend**: Vite + React 19 (Lucide Icons, dynamic Map layouts, custom experience filters like Food and Sacred/Spiritual)
- **Styling**: Vanilla CSS custom properties (earthy warm aesthetic, modern glassmorphic surfaces, fixed dotted grid background mesh, micro-interactions, responsive CSS grids)
- **Backend**: Node.js 22 + Express
- **AI Engine**: Gemini 2.5 Flash (`@google/genai`) with Google Search Grounding & dynamic local mock promotions
- **Places & Maps**: GCP Places API (New) & Geocoding
- **Deployment**: Docker container on Cloud Run + Cloud Build

---

## 📂 Project Structure

```
wandersoul/
├── client/                    # Vite + React frontend
│   ├── public/                # Static assets (Favicons, SVG)
│   ├── src/
│   │   ├── components/        # Reusable UI (Navbar, SearchBar, ChatGuide, DiscoveryCard)
│   │   ├── pages/             # Layout pages (Landing, Explorer, Storyteller, Experiences, Events)
│   │   ├── styles/            # CSS variables & global resets
│   │   ├── App.jsx            # Main SPA State manager
│   │   └── main.jsx           # Entrypoint
│   └── package.json
├── server/                    # Express backend
│   ├── src/
│   │   ├── middleware/        # Rate Limiting, CORS, Security Headers
│   │   ├── routes/            # API Route endpoints (/api/discover, /api/chat, etc.)
│   │   ├── services/          # Gemini integrations & Google Places
│   │   └── index.js           # Server Entrypoint
│   ├── tests/                 # Unit tests (Vitest)
│   ├── package.json
│   └── .env                   # Local server environment secrets
├── Dockerfile                 # Multi-stage production build
├── cloudbuild.yaml            # automated CI/CD pipeline script
└── README.md
```

---

## ⚡ Getting Started (Local Development)

### 1. Configure Secrets
Create a file named `.env` inside the `server/` directory:
```bash
PORT=8080
NODE_ENV=development

# Get one from: https://aistudio.google.com
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Enable: Geocoding API & Places API (New) on GCP Console
GOOGLE_MAPS_API_KEY="YOUR_GOOGLE_MAPS_API_KEY"
```
*Note: If no API keys are configured, WanderSoul automatically switches to a beautiful local simulation mode so all pages, timeline flows, and chat guide streaming can be fully tested.*

### 2. Start the Backend Server
```bash
cd server
npm start
```
*The server will run on `http://localhost:8080`.*

### 3. Start the Frontend Dev Server
In a new terminal window:
```bash
cd client
npm run dev
```
*Vite will start the client on `http://localhost:5173`.*

---

## 🧪 Testing & Audits

### Run Backend Tests
Ensure your server works correctly by running:
```bash
cd server
npm test
```

### Validate CSS Design & Accessibilities
The application satisfies **WCAG 2.1 AA** standards:
- All cards, buttons, and inputs are keyboard navigable.
- Form inputs have explicit labels and accessibility markers (`aria-label`).
- High-contrast, solid earth colors ensure readability without relying on transparent overlays.

---

## 🚀 GCP Production Deployment

### Option 1: Source-Based Deploy (Recommended)
You can deploy directly from your local terminal with one command (make sure you are authenticated with `gcloud`):
```bash
gcloud run deploy wandersoul --source . --region asia-south1 --allow-unauthenticated
```

### Option 2: CI/CD Cloud Build
Submit a build using the configured `cloudbuild.yaml`:
```bash
gcloud builds submit --config cloudbuild.yaml
```
