# DatePe Profile Photo Analyzer (MERN + ES Modules + Google Gemini Vision)

A clean, readable full-stack **Profile Photo Analyzer** for the **DatePe Frontend Engineer Assignment** (Ruvox Technologies).

## Folder & File Structure

```text
DatePe/
├── package.json                        # Root script: runs server & client concurrently
├── .gitignore
├── README.md
├── server/                             # Express + Node.js + Optional MongoDB (ES Modules)
│   ├── package.json                    # "type": "module"
│   ├── .env.example
│   ├── .env                            # Local secrets (gitignored)
│   └── src/
│       ├── index.js                    # Server entry point
│       ├── app.js                      # Express CORS, Helmet, rate limit & error handler
│       ├── config/
│       │   ├── env.js                  # Dynamic .env loader for GEMINI_API_KEY & settings
│       │   └── db.js                   # Optional MongoDB Mongoose connection + schema
│       ├── constants/
│       │   └── scoringRubric.js        # Weights, pixel thresholds, policy caps & fairness rules
│       ├── routes/
│       │   └── analysisRoutes.js       # /api/health, /api/rubric, /api/analyze/single, /api/analyze/batch
│       ├── services/
│       │   ├── imageMetrics.js         # Sharp pixel metrics (resolution, brightness, Laplacian blur) + 1024px resize
│       │   ├── geminiVision.js         # @google/genai structured JSON signal extraction + Flash fallback
│       │   └── scoringEngine.js        # Weighted scoring, AI rule overrides, upgrade tips & 3-photo ranker
│       └── __tests__/
│           └── scoringEngine.test.js   # Node native unit tests
└── client/                             # React 19 + Vite + Tailwind CSS v4 (ES Modules)
    ├── package.json
    ├── .env.example
    ├── vite.config.js                  # Proxies /api -> http://localhost:5000
    └── src/
        ├── App.jsx                     # Clean single & 3-photo mode shell
        ├── services/api.js             # Fetch helpers for /api endpoints
        ├── utils/report.js             # Markdown report export for submission
        └── components/
            ├── ScoreGauge.jsx          # SVG /10 score meter
            ├── SingleAnalyzer.jsx      # DatePe card preview + 4-part analysis report
            ├── BatchRanker.jsx         # Bonus 3-photo ranked podium
            └── RubricModal.jsx         # Scoring weights & fairness modal
```

## Deployment (Render + Vercel)

- **Frontend (Vercel):** `VERCEL WILL BE HERE` (Root Directory: `client`, optional env var `VITE_API_URL=https://datepe-0911.onrender.com`)
- **Backend (Render):** `https://datepe-0911.onrender.com` (Root Directory: `server`, env vars: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `CLIENT_ORIGIN=VERCEL WILL BE HERE`)
- **Local Development:** Leave `VITE_API_URL` empty in `client/.env` so Vite proxies `/api` to `http://localhost:5000`.

## Setup

1. Create a free Gemini API key at **https://aistudio.google.com/apikey** (standard keys start with `AIza...` and are ~39 characters).
2. Paste it into `server/.env`:
   ```env
   GEMINI_API_KEY=your_actual_key_here
   ```Could not analyze photo

Google rejected this AQ.* Vertex/Cloud key (403): Agent Platform API has not been used in project 167996557633 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/aiplatform.googleapis.com/overview?project=167996557633 then retry. If you enabled this API recently, wait a few minutes for the action to propagate to our systems and retry.. This project is suspended or lacks Vertex AI enabled. Create a fresh free Google AI Studio key (starts with "AIza...") in a new active project at https://aistudio.google.com/apikey and update server/.env.
3. Run both frontend and backend from `DatePe/`:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`
4. Run unit tests & build verification:
   ```bash
   npm test
   npm run build
   ```
