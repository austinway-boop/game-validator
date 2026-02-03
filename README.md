# 🎮 Game Validator

**The World's Most Comprehensive Game Idea Validation Tool**

Validate your game idea against real market data from 20,000+ Steam releases. Get success rates, market analysis, competition insights, and actionable recommendations.

## Quick Start

```powershell
# Start the servers
.\START.ps1

# Open in browser
start http://localhost:5173

# Stop when done
.\STOP.ps1
```

## Features

### 📊 7-Dimension Analysis
- **Genre Analysis** - Success rates, lifecycle phase, trends
- **Market Size** - TAM/SAM/SOM calculations
- **Competition** - Saturation analysis, quality bar assessment
- **Viral Potential** - Streamability, clip-worthiness
- **Dev Risk** - Timeline, team size, scope analysis
- **Monetization** - Price psychology, revenue projections
- **Streamability** - Twitch/YouTube appeal scoring

### 🔥 Great Conjunction Detection
Identifies genres where player demand exceeds supply:
- Friend-Slop / Co-op Chaos (15% success rate!)
- Horror Casino (12% success rate)
- Job Simulators (34.7% success rate!)
- Idle/Incremental games
- Horror (3.2% - 3x platformer success!)

### 📈 Real Market Data
Based on:
- How To Market A Game (Chris Zukowski)
- GameDiscoverCo (Simon Carless)
- VGInsights
- SteamDB
- Developer postmortems

### 🎯 Additional Features
- **History** - Saved validations (localStorage)
- **Competitor Search** - RAWG API integration
- **Export Reports** - Download or copy summaries
- **Quick Ideas** - Pre-built concepts to test
- **Radar Charts** - Visual score breakdown

## API Endpoints

```
POST /api/validate     - Full validation analysis
GET  /api/genres       - Genre data with success rates
POST /api/competitors  - Find similar games (RAWG)
GET  /api/health       - Health check
```

### Example API Call

```powershell
$body = '{"title":"Zombie Shop","genre":"job_simulator","features":["Horror","Funny/Comedy"],"pricePoint":9.99}'
Invoke-RestMethod -Uri "http://localhost:3000/api/validate" -Method POST -ContentType "application/json" -Body $body
```

## Tech Stack

- **Backend**: Node.js, Express
- **Frontend**: React, Tailwind CSS, Recharts
- **Data**: JSON files with curated market research

## File Structure

```
game-validator/
├── START.ps1              # Start servers
├── STOP.ps1               # Stop servers
├── src/
│   ├── server/
│   │   ├── index.js       # Express server
│   │   ├── data/          # Genre data, benchmarks
│   │   ├── services/      # Analysis engines
│   │   └── routes/        # API routes
│   └── client/
│       └── src/
│           └── App.jsx    # React frontend
```

## Key Insights Encoded

1. **2D Platformers**: 0.18% success rate, median revenue $467 - AVOID
2. **Job Simulators**: 34.7% success rate - GREAT CONJUNCTION
3. **Horror**: Accepts jank, 3x platformer success, best for first-time devs
4. **Price $3-8**: Impulse zone - "JUST BUY IT" effect
5. **Price $10-25**: Uncanny valley - AVOID this range

---

Built for indie game developers who want to ship hits, not just games.
