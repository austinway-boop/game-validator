# Game Validator - Architecture Document
## The World's Most Comprehensive Game Idea Validation Tool

---

## Vision
A tool that takes a game idea and validates it against EVERYTHING we know about what makes games succeed, using real data, AI analysis, and proven patterns from 1000+ sources of research.

---

## Core Validation Modules

### 1. **Genre Viability Analysis**
- Success rate by genre (data from HTMAG research)
- Survivorship bias check (total released vs hits)
- Winner-take-all dynamics detection
- Genre lifecycle phase (proto → definer → variants → oligopoly)

### 2. **Market Size Estimation**
- TAM (Total Addressable Market) by genre
- SAM (Serviceable Available Market) based on platform
- SOM (Serviceable Obtainable Market) realistic capture estimate
- Revenue projection ranges (median, p25, p75, p90)

### 3. **Competition Analysis**
- Direct competitors (same genre, same platform)
- Indirect competitors (similar gameplay loops)
- Saturation index (games released / games succeeded)
- Quality bar analysis (what's the minimum to compete?)

### 4. **Trend Detection**
- Rising/falling genre indicators
- "Great Conjunction" opportunities (demand > supply)
- Streamer interest patterns
- Festival performance correlation

### 5. **Audience Analysis**
- Target player profiles
- Platform demographic fit
- Geographic opportunity zones
- Community size estimation

### 6. **Monetization Viability**
- Optimal price point analysis
- F2P vs Premium decision matrix
- LTV estimation
- Conversion rate benchmarks

### 7. **Platform Fit Score**
- Steam fit score (hardcore audience match)
- Mobile fit score (soft launch viability)
- Console fit score (platform deal potential)
- Cross-platform opportunity

### 8. **Marketing Difficulty Score**
- Viral potential (streamability, shareability)
- Capsule art complexity
- Social media hooks
- Festival eligibility

### 9. **Development Risk Assessment**
- Team size requirements
- Timeline estimation
- Budget range
- Technical complexity

### 10. **Comprehensive Validation Score**
- Weighted aggregate of all modules
- Risk/reward matrix
- Go/No-Go recommendation
- Pivot suggestions

---

## Data Sources

### Built-in Data (from research)
- Genre success rates 2022-2025
- Steam market patterns
- Mobile soft launch benchmarks
- Wishlist conversion rates
- Demo playtime benchmarks
- Festival performance data
- Price point psychology

### External APIs
- **RAWG API** - Game database (500K+ games)
  - Competitors lookup
  - Genre trends
  - Release patterns
- **Groq API** - Fast LLM analysis
  - Natural language processing
  - Concept analysis
  - Market positioning suggestions

### Real-time Data (Web scraping)
- SteamDB trending
- VGInsights (if accessible)
- Reddit sentiment (r/gamedev, r/indiegaming)

---

## Tech Stack

### Backend
- **Runtime:** Node.js 20+
- **Framework:** Express.js
- **Database:** SQLite (portable, no setup)
- **AI:** Groq API (fast inference), fallback to local

### Frontend
- **Framework:** React 18
- **Styling:** Tailwind CSS
- **Charts:** Recharts
- **State:** React Query

### Build
- **Bundler:** Vite
- **TypeScript:** Full type safety

---

## API Endpoints

### Analysis
```
POST /api/validate
Body: { title, genre, description, platform, features }
Returns: Full validation report

GET /api/genres
Returns: All genre data with success rates

GET /api/benchmarks
Returns: Market benchmarks and thresholds

POST /api/competitors
Body: { genre, keywords }
Returns: List of similar games from RAWG
```

### Reports
```
GET /api/report/:id
Returns: Saved validation report

GET /api/reports
Returns: User's saved reports
```

---

## Validation Algorithm

### Phase 1: Genre Check (Instant Kill)
```
IF genre_success_rate < 0.5% AND NOT exceptional_niche:
    FLAG: "Genre is extremely risky. Consider pivoting."
    SCORE -= 30
```

### Phase 2: Competition Check
```
saturation_index = games_released_last_year / games_with_1000_reviews
IF saturation_index > 50:
    FLAG: "Highly saturated market"
ELIF saturation_index < 10:
    FLAG: "Blue ocean opportunity"
```

### Phase 3: Trend Check
```
IF genre IN great_conjunction_genres:
    BONUS += 20
    FLAG: "Currently in 'Great Conjunction' - high opportunity window"
```

### Phase 4: Development Feasibility
```
team_match = estimate_team_requirements(scope)
IF team_size < team_match.minimum:
    WARNING: "May need more team or reduced scope"
```

### Phase 5: Score Aggregation
```
score = weighted_sum([
    genre_viability * 0.25,
    market_size * 0.15,
    competition * 0.15,
    trend * 0.15,
    monetization * 0.10,
    marketing_ease * 0.10,
    dev_feasibility * 0.10
])
```

---

## UI Components

### 1. Input Form
- Game title
- Primary genre (dropdown with success rate shown)
- Secondary genre (optional)
- Target platform(s)
- Core mechanic description
- Unique selling point
- Team size
- Estimated dev time
- Budget range

### 2. Results Dashboard
- **Overall Score** (0-100 with color coding)
- **Radar Chart** (8 dimensions)
- **Key Insights** (top 5 findings)
- **Risk Factors** (red flags)
- **Opportunities** (green flags)
- **Similar Games** (from RAWG)
- **Recommended Actions**
- **Pivot Suggestions**

### 3. Deep Dive Panels
- Expandable sections for each module
- Data sources cited
- Confidence intervals
- Historical comparisons

---

## File Structure
```
game-validator/
├── package.json
├── README.md
├── ARCHITECTURE.md
├── .env.example
├── src/
│   ├── server/
│   │   ├── index.js
│   │   ├── routes/
│   │   │   ├── validate.js
│   │   │   ├── genres.js
│   │   │   └── competitors.js
│   │   ├── services/
│   │   │   ├── genreAnalyzer.js
│   │   │   ├── marketSizer.js
│   │   │   ├── competitionAnalyzer.js
│   │   │   ├── trendDetector.js
│   │   │   ├── monetizationAnalyzer.js
│   │   │   ├── platformFitter.js
│   │   │   ├── marketingScorer.js
│   │   │   ├── riskAssessor.js
│   │   │   └── scoreAggregator.js
│   │   ├── data/
│   │   │   ├── genreData.json
│   │   │   ├── benchmarks.json
│   │   │   └── greatConjunction.json
│   │   └── utils/
│   │       ├── rawgClient.js
│   │       ├── groqClient.js
│   │       └── webScraper.js
│   └── client/
│       ├── index.html
│       ├── src/
│       │   ├── App.jsx
│       │   ├── components/
│       │   │   ├── InputForm.jsx
│       │   │   ├── ResultsDashboard.jsx
│       │   │   ├── ScoreGauge.jsx
│       │   │   ├── RadarChart.jsx
│       │   │   ├── InsightCards.jsx
│       │   │   ├── SimilarGames.jsx
│       │   │   └── DeepDivePanels.jsx
│       │   └── styles/
│       │       └── globals.css
│       └── vite.config.js
└── database/
    └── validator.db
```

---

## Success Criteria

1. **Accuracy:** Correctly identifies high-risk genres
2. **Comprehensiveness:** Covers all major validation dimensions
3. **Speed:** Full validation in <5 seconds
4. **Usability:** Non-technical users can understand results
5. **Actionability:** Provides specific, actionable recommendations

---

## Future Enhancements (Post-MVP)
- Steam store page scraping for real-time competitor data
- Integration with Steamworks (for users with dev accounts)
- Historical trend charts
- Multiplayer/co-op special analysis
- Publisher pitch deck generator
- A/B test capsule art suggestions
