# GeoScore — Real Estate Micro-Climate Scorer

A web application that evaluates any location based on environmental factors including air quality, walkability, and natural disaster risks.

🔗 **Live Demo:** [your-deployment-link-here]

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla HTML, CSS, JavaScript (single-file, zero dependencies) |
| Geocoding | OpenCage Geocoding API |
| Air Quality | Open-Meteo Air Quality API (free, no key) |
| Walkability | OpenStreetMap Overpass API (free, no key) |
| Earthquake Risk | USGS Earthquake Hazards API (free, no key) |
| Flood Risk | Open-Meteo Forecast + Elevation API (free, no key) |
| Deployment | Vercel / Netlify |

---

## Application Flow

```
User Input (Address)
      ↓
OpenCage Geocoding → lat / lon
      ↓
Parallel API Calls:
  ├── Open-Meteo Air Quality  → AQI, PM2.5
  ├── Overpass API            → Nearby amenity count
  ├── USGS Earthquake API     → Quake count + magnitude (past 12 months)
  └── Open-Meteo Forecast     → Avg precipitation + elevation
      ↓
Scoring Engine (weighted formula)
      ↓
Dashboard UI
```

---

## Features Implemented

- ✅ Address → lat/lon geocoding (OpenCage)
- ✅ AQI Score (US standard, via Open-Meteo)
- ✅ PM2.5 Levels (µg/m³)
- ✅ Walkability Indicator (amenity count in 1km radius via Overpass)
- ✅ Earthquake Risk (USGS 12-month query)
- ✅ Flood Risk (elevation + precipitation analysis)
- ✅ Overall Location Score (0–100)
- ✅ Clean dashboard UI with score rings, bars, and cards
- ✅ Loading states with step-by-step feedback
- ✅ Error handling for failed API requests
- ✅ Fully responsive design
- ✅ API key stored locally (no re-entry needed)
- ✅ Animated score reveal

---

## Scoring Logic

### Individual Scores (each 0–100, higher = better)

**Air Quality Score (30% weight)**
| AQI Range | Score |
|---|---|
| 0–50 | 100 |
| 51–100 | 75 |
| 101–150 | 50 |
| 151–200 | 30 |
| 201–300 | 10 |
| 300+ | 0 |

**Walkability Score (25% weight)**
```
score = min(100, (amenity_count / 30) × 100)
```
Based on number of restaurants, shops, parks, schools within 1km radius.

**Earthquake Risk Score (25% weight)**
| Condition | Score |
|---|---|
| 0 quakes, max M < 2 | 100 |
| ≤5 quakes or M < 4 | 75 |
| ≤10 quakes or M < 5 | 55 |
| >10 quakes or M ≥ 5 | 30 |
| >20 quakes or M ≥ 6 | 10 |

**Flood Risk Score (20% weight)**
Based on elevation (metres above sea level) and average precipitation.
| Condition | Score |
|---|---|
| Elevation ≥ 50m, low rain | 100 |
| Moderate elevation or rain | 70 |
| Low elevation and moderate rain | 50 |
| Low elevation and high rain | 30 |
| < 10m elevation and heavy rain | 15 |

### Overall Score Formula
```
Overall = (AQI_score × 0.30) + (Walk_score × 0.25) + (EQ_score × 0.25) + (Flood_score × 0.20)
```

---

## API Details

| API | Endpoint | Key Required |
|---|---|---|
| OpenCage | `https://api.opencagedata.com/geocode/v1/json` | ✅ Free (2,500 req/day) |
| Open-Meteo Air Quality | `https://air-quality-api.open-meteo.com/v1/air-quality` | ❌ None |
| Overpass (OSM) | `https://overpass-api.de/api/interpreter` | ❌ None |
| USGS Earthquake | `https://earthquake.usgs.gov/fdsnws/event/1/query` | ❌ None |
| Open-Meteo Forecast | `https://api.open-meteo.com/v1/forecast` | ❌ None |
| Open-Meteo Elevation | `https://api.open-meteo.com/v1/elevation` | ❌ None |

---

## Setup Instructions

### Option A — Run Locally

```bash
# No build step needed — it's a single HTML file
# Just open index.html in your browser
open index.html
```

Then enter your OpenCage API key in the field shown on the page. It saves to localStorage.

### Option B — Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from the project folder
vercel

# Follow prompts — select "Other" for framework
```

### Option C — Deploy to Netlify

1. Drag and drop the `index.html` file onto Netlify's deploy page at app.netlify.com
2. Done — instant live URL.

### Getting Your Free OpenCage API Key

1. Go to [opencagedata.com/users/sign_up](https://opencagedata.com/users/sign_up)
2. Sign up with email (no credit card)
3. Copy your API key from the dashboard
4. Paste it in the app's key input field

---

## Project Structure

```
real-estate-scorer/
└── index.html      # Complete single-file application
    ├── CSS          (design system, layout, components)
    ├── HTML         (dashboard, cards, loading states)
    └── JavaScript
        ├── geocode()           - OpenCage geocoding
        ├── fetchAirQuality()   - Open-Meteo AQI + PM2.5
        ├── fetchWalkability()  - Overpass amenity count
        ├── fetchEarthquakes()  - USGS quake history
        ├── fetchFloodRisk()    - Elevation + precipitation
        ├── computeScores()     - Weighted scoring engine
        └── renderDashboard()   - UI rendering
```

---

## Design Decisions

- **Single-file architecture** — zero build step, instant Netlify/Vercel deployment
- **Progressive API calls** — geocode first, then parallel fetch for performance
- **LocalStorage for API key** — users only enter it once
- **Graceful degradation** — each API failure is caught independently so partial data still shows
- **Dark theme with CSS variables** — clean, readable, real-estate appropriate

---

*Built for ADG Web Domain Recruitment Task*
