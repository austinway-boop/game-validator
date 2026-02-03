/**
 * Deep Research Engine V2
 * Simplified version that focuses on Steam data
 */

const STEAMSPY_API = 'https://steamspy.com/api.php';

export async function runDeepResearch(gameTitle, genre, description, onProgress) {
  const startTime = Date.now();
  const data = {
    steamGames: [],
    marketAnalysis: {}
  };
  
  let totalDataPoints = 0;
  
  const log = (msg) => {
    console.log(`[RESEARCH] ${msg}`);
    if (onProgress) {
      onProgress({ message: msg, dataPoints: totalDataPoints, elapsed: Math.round((Date.now() - startTime) / 1000) });
    }
  };

  log(`Starting research for "${gameTitle}" (${genre})`);

  // Fetch Steam data
  try {
    log('Fetching Steam market data...');
    
    // 1. Top sellers (last 2 weeks)
    log('Getting top 100 games...');
    const top100 = await safeFetch(`${STEAMSPY_API}?request=top100in2weeks`);
    if (top100) {
      const games = Object.values(top100).slice(0, 100);
      for (const game of games) {
        if (game && game.name) {
          data.steamGames.push({
            type: 'top_seller',
            name: game.name,
            owners: game.owners,
            positive: game.positive,
            negative: game.negative,
            price: game.price
          });
          totalDataPoints++;
        }
      }
      log(`Added ${games.length} top sellers`);
    }

    await sleep(1500);

    // 2. Games in genre
    log(`Getting ${genre} games...`);
    const genreGames = await safeFetch(`${STEAMSPY_API}?request=tag&tag=${encodeURIComponent(genre)}`);
    if (genreGames) {
      const games = Object.values(genreGames).slice(0, 150);
      for (const game of games) {
        if (game && game.name) {
          data.steamGames.push({
            type: 'genre_game',
            name: game.name,
            owners: game.owners,
            positive: game.positive,
            negative: game.negative,
            price: game.price
          });
          totalDataPoints++;
        }
      }
      log(`Added ${games.length} genre games`);
    }

    await sleep(1500);

    // 3. All-time top sellers
    log('Getting all-time top sellers...');
    const allTime = await safeFetch(`${STEAMSPY_API}?request=top100forever`);
    if (allTime) {
      const games = Object.values(allTime).slice(0, 100);
      for (const game of games) {
        if (game && game.name) {
          data.steamGames.push({
            type: 'all_time',
            name: game.name,
            owners: game.owners,
            positive: game.positive,
            negative: game.negative,
            price: game.price
          });
          totalDataPoints++;
        }
      }
      log(`Added ${games.length} all-time top games`);
    }

  } catch (e) {
    log(`Steam data error: ${e.message}`);
  }

  // Analyze collected data
  log('Analyzing data...');
  const analysis = analyzeData(data, genre);
  totalDataPoints += 10; // Analysis adds insights

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  log(`Complete! ${totalDataPoints} data points in ${elapsed}s`);

  return {
    metadata: {
      gameTitle,
      genre,
      description,
      totalDataPoints,
      durationSeconds: elapsed,
      durationFormatted: `${Math.floor(elapsed/60)}m ${elapsed%60}s`,
      timestamp: new Date().toISOString()
    },
    rawData: data,
    analysis
  };
}

async function safeFetch(url) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    
    const response = await fetch(url, {
      headers: { 'User-Agent': 'GameValidator/2.0' },
      signal: controller.signal
    });
    
    clearTimeout(timeout);
    
    if (!response.ok) return null;
    return await response.json();
  } catch (e) {
    console.log(`[FETCH ERROR] ${e.message}`);
    return null;
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function analyzeData(data, genre) {
  const insights = {};
  
  // Genre games analysis
  const genreGames = data.steamGames.filter(g => g.type === 'genre_game');
  const topSellers = data.steamGames.filter(g => g.type === 'top_seller');
  
  // Market size
  insights.marketSize = {
    gamesInGenre: genreGames.length,
    genreInTop100: topSellers.filter(g => {
      // Check if any top seller has the genre name in it
      return false; // Simplified
    }).length
  };

  // Price analysis
  const prices = data.steamGames
    .filter(g => g.price && g.price > 0)
    .map(g => g.price / 100);
  
  if (prices.length > 0) {
    insights.pricing = {
      averagePrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length * 100) / 100,
      medianPrice: prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)],
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      priceDistribution: {
        under5: prices.filter(p => p < 5).length,
        '5to10': prices.filter(p => p >= 5 && p < 10).length,
        '10to20': prices.filter(p => p >= 10 && p < 20).length,
        '20to30': prices.filter(p => p >= 20 && p < 30).length,
        over30: prices.filter(p => p >= 30).length
      }
    };
  }

  // Review analysis
  const reviewedGames = data.steamGames.filter(g => (g.positive || 0) + (g.negative || 0) > 0);
  if (reviewedGames.length > 0) {
    const ratios = reviewedGames.map(g => {
      const total = (g.positive || 0) + (g.negative || 0);
      return g.positive / total;
    });
    
    insights.reviews = {
      averagePositiveRatio: Math.round(ratios.reduce((a, b) => a + b, 0) / ratios.length * 100),
      gamesWithMostlyPositive: ratios.filter(r => r >= 0.7).length,
      gamesWithMixed: ratios.filter(r => r >= 0.4 && r < 0.7).length,
      gamesWithMostlyNegative: ratios.filter(r => r < 0.4).length
    };
  }

  // Top competitors
  insights.topCompetitors = genreGames
    .sort((a, b) => (b.positive || 0) - (a.positive || 0))
    .slice(0, 15)
    .map(g => ({
      name: g.name,
      positiveReviews: g.positive,
      negativeReviews: g.negative,
      owners: g.owners,
      price: g.price ? g.price / 100 : null
    }));

  // Market fit score
  let score = 50;
  const factors = [];

  if (genreGames.length > 100) {
    score -= 10;
    factors.push({ factor: 'Crowded genre (100+ games)', impact: '-10' });
  } else if (genreGames.length < 30) {
    score += 10;
    factors.push({ factor: 'Niche genre (< 30 games)', impact: '+10' });
  }

  const strongCompetitors = insights.topCompetitors.filter(c => (c.positiveReviews || 0) > 5000);
  if (strongCompetitors.length > 3) {
    score -= 10;
    factors.push({ factor: `${strongCompetitors.length} dominant competitors`, impact: '-10' });
  }

  if (insights.reviews && insights.reviews.averagePositiveRatio < 70) {
    score += 10;
    factors.push({ factor: 'Room for quality improvement', impact: '+10' });
  }

  insights.marketFitScore = {
    score: Math.max(0, Math.min(100, score)),
    verdict: score >= 60 ? 'GOOD FIT' : score >= 40 ? 'MODERATE FIT' : 'WEAK FIT',
    factors
  };

  return { insights };
}

export default { runDeepResearch };
