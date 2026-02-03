import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const benchmarks = JSON.parse(readFileSync(join(__dirname, '../data/benchmarks.json'), 'utf-8'));
const genreData = JSON.parse(readFileSync(join(__dirname, '../data/genreData.json'), 'utf-8'));

export function analyzeMarketSize(genreKey, platform, pricePoint) {
  const genre = genreData.genres[genreKey];
  if (!genre) {
    return { score: 0, error: 'Unknown genre' };
  }
  
  let score = 50;
  const insights = [];
  const warnings = [];
  
  // Calculate TAM (Total Addressable Market)
  const steamMarket = benchmarks.steam_market_2025;
  const genreGamesReleased = genre.games_released_2025 || 500;
  
  // Estimate total potential players in genre
  const avgReviewsPerHit = 5000;
  const reviewsToPlayersRatio = 50; // ~50 players per review
  const estimatedPlayersInGenre = genre.hits_2025 * avgReviewsPerHit * reviewsToPlayersRatio;
  
  const tam = estimatedPlayersInGenre * (pricePoint || 15);
  const sam = tam * 0.3; // Serviceable available (30% of total)
  const som = sam * genre.success_rate; // Realistic capture
  
  insights.push({
    type: 'info',
    message: `Estimated Total Addressable Market (TAM): $${(tam / 1000000).toFixed(1)}M`,
    impact: 'HIGH'
  });
  
  insights.push({
    type: 'info',
    message: `Serviceable Available Market (SAM): $${(sam / 1000000).toFixed(1)}M`,
    impact: 'MEDIUM'
  });
  
  insights.push({
    type: 'info',
    message: `Realistic Capture (SOM at ${(genre.success_rate * 100).toFixed(1)}% success rate): $${(som / 1000).toFixed(0)}K`,
    impact: 'HIGH'
  });
  
  // Revenue projections
  const medianRevenue = genre.median_revenue || 25000;
  const p90Revenue = genre.p90_revenue || 200000;
  
  insights.push({
    type: 'info',
    message: `Revenue Projections:`,
    impact: 'HIGH',
    details: {
      pessimistic: `$${(medianRevenue * 0.5 / 1000).toFixed(0)}K (below median)`,
      median: `$${(medianRevenue / 1000).toFixed(0)}K (genre median)`,
      optimistic: `$${(p90Revenue / 1000).toFixed(0)}K (top 10%)`,
      breakout: `$${(p90Revenue * 3 / 1000).toFixed(0)}K+ (viral hit)`
    }
  });
  
  // Market saturation check
  const saturationIndex = genreGamesReleased / (genre.hits_2025 || 1);
  
  if (saturationIndex < 10) {
    score += 20;
    insights.push({
      type: 'positive',
      message: `🌊 Blue Ocean: Low saturation (${saturationIndex.toFixed(0)}:1 ratio)`,
      impact: 'HIGH'
    });
  } else if (saturationIndex < 30) {
    score += 10;
    insights.push({
      type: 'positive',
      message: `Moderate competition (${saturationIndex.toFixed(0)}:1 ratio)`,
      impact: 'MEDIUM'
    });
  } else if (saturationIndex < 100) {
    insights.push({
      type: 'neutral',
      message: `Competitive market (${saturationIndex.toFixed(0)}:1 ratio)`,
      impact: 'MEDIUM'
    });
  } else {
    score -= 15;
    warnings.push({
      type: 'warning',
      message: `⚠️ Highly saturated: ${saturationIndex.toFixed(0)} games released per success`,
      impact: 'HIGH'
    });
  }
  
  // Platform analysis
  const platformInsights = analyzePlatform(platform, genre);
  score += platformInsights.scoreModifier;
  insights.push(...platformInsights.insights);
  warnings.push(...platformInsights.warnings);
  
  // Price point analysis
  const priceInsights = analyzePrice(pricePoint, genre);
  score += priceInsights.scoreModifier;
  insights.push(...priceInsights.insights);
  warnings.push(...priceInsights.warnings);
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    tam,
    sam,
    som,
    saturation_index: saturationIndex,
    revenue_projections: {
      pessimistic: medianRevenue * 0.5,
      median: medianRevenue,
      optimistic: p90Revenue,
      breakout: p90Revenue * 3
    },
    insights,
    warnings,
    rating: getScoreRating(score)
  };
}

function analyzePlatform(platform, genre) {
  const insights = [];
  const warnings = [];
  let scoreModifier = 0;
  
  const platformLower = (platform || 'steam').toLowerCase();
  
  if (platformLower.includes('steam')) {
    insights.push({
      type: 'info',
      message: 'Steam: Hardcore audience, expects depth and replayability',
      impact: 'HIGH'
    });
    
    // Check Steam fit
    const casualWarningGenres = ['puzzle', 'casual', 'educational'];
    if (casualWarningGenres.some(g => genre.name?.toLowerCase().includes(g))) {
      scoreModifier -= 10;
      warnings.push({
        type: 'warning',
        message: 'Steam audience rejects "casual" games. Describe as satisfying/deep instead.',
        impact: 'HIGH'
      });
    }
    
    // Check if genre is Steam-friendly
    const steamFriendlyGenres = ['horror', 'roguelike', 'simulation', 'strategy', 'rpg'];
    if (steamFriendlyGenres.some(g => genre.name?.toLowerCase().includes(g))) {
      scoreModifier += 10;
      insights.push({
        type: 'positive',
        message: 'Genre is traditionally strong on Steam',
        impact: 'MEDIUM'
      });
    }
  }
  
  if (platformLower.includes('mobile')) {
    insights.push({
      type: 'info',
      message: 'Mobile: F2P dominant, soft launch critical for validation',
      impact: 'HIGH'
    });
    
    insights.push({
      type: 'info',
      message: 'Recommended soft launch: Philippines (tech test) → Denmark/Australia (monetization)',
      impact: 'MEDIUM'
    });
  }
  
  if (platformLower.includes('console')) {
    insights.push({
      type: 'info',
      message: 'Console: Platform deals can provide 80-85% of revenue for some indies',
      impact: 'HIGH'
    });
    
    warnings.push({
      type: 'warning',
      message: 'Console requires dev kits and certification - longer timeline',
      impact: 'MEDIUM'
    });
  }
  
  return { insights, warnings, scoreModifier };
}

function analyzePrice(pricePoint, genre) {
  const insights = [];
  const warnings = [];
  let scoreModifier = 0;
  
  const price = parseFloat(pricePoint) || 15;
  const priceZones = benchmarks.price_psychology;
  
  // Check price zone
  if (price <= 4.99) {
    scoreModifier += 15;
    insights.push({
      type: 'positive',
      message: `💰 IMPULSE ZONE ($${price}): Streamers say "JUST BUY IT" - high viral coefficient`,
      impact: 'HIGH'
    });
    insights.push({
      type: 'positive',
      message: 'No wishlist waiting - instant purchase decisions',
      impact: 'MEDIUM'
    });
  } else if (price >= 10 && price <= 25) {
    scoreModifier -= 10;
    warnings.push({
      type: 'warning',
      message: `⚠️ UNCANNY VALLEY ($${price}): Not prestigious enough to hype, not cheap enough to impulse buy`,
      impact: 'HIGH'
    });
    warnings.push({
      type: 'warning',
      message: 'Consider: Lower to impulse zone ($3-8) OR raise to premium with more content ($30+)',
      impact: 'HIGH'
    });
  } else if (price >= 30) {
    insights.push({
      type: 'neutral',
      message: `Premium price ($${price}): Requires strong marketing, reviews, and proof of value`,
      impact: 'HIGH'
    });
    
    // Check if genre supports premium
    const premiumGenres = ['rpg', 'simulation', 'strategy', 'survival', 'open_world'];
    if (premiumGenres.some(g => genre.name?.toLowerCase().includes(g))) {
      scoreModifier += 5;
      insights.push({
        type: 'positive',
        message: 'Genre traditionally supports premium pricing',
        impact: 'MEDIUM'
      });
    } else {
      warnings.push({
        type: 'warning',
        message: 'Genre may not support premium pricing - validate demand first',
        impact: 'MEDIUM'
      });
    }
  }
  
  return { insights, warnings, scoreModifier };
}

export function analyzeCompetition(genreKey, description) {
  const genre = genreData.genres[genreKey];
  if (!genre) {
    return { score: 0, error: 'Unknown genre' };
  }
  
  let score = 50;
  const insights = [];
  const warnings = [];
  
  // Calculate competition metrics
  const gamesReleased = genre.games_released_2025 || 500;
  const hits = genre.hits_2025 || 10;
  const competitionRatio = gamesReleased / hits;
  
  insights.push({
    type: 'info',
    message: `${gamesReleased} games released in 2025, ${hits} reached success threshold`,
    impact: 'HIGH'
  });
  
  insights.push({
    type: 'info',
    message: `Competition ratio: ${competitionRatio.toFixed(0)}:1 (games per success)`,
    impact: 'HIGH'
  });
  
  // Quality bar analysis
  if (genre.examples && genre.examples.length > 0) {
    insights.push({
      type: 'info',
      message: `Reference games to study: ${genre.examples.join(', ')}`,
      impact: 'MEDIUM'
    });
    
    warnings.push({
      type: 'info',
      message: `You should play ALL ${Math.min(30, gamesReleased)} recent games in this genre before designing`,
      impact: 'HIGH'
    });
  }
  
  // Winner-take-all check
  if (genre.winner_take_all) {
    score -= 20;
    warnings.push({
      type: 'critical',
      message: '⚠️ Winner-take-all market: Top games capture most revenue, long tail gets scraps',
      impact: 'CRITICAL'
    });
  }
  
  // Differentiation requirements
  if (competitionRatio > 50) {
    warnings.push({
      type: 'warning',
      message: 'High competition requires STRONG differentiation - what makes yours unique?',
      impact: 'HIGH'
    });
  } else if (competitionRatio < 15) {
    score += 15;
    insights.push({
      type: 'positive',
      message: 'Lower competition - differentiation less critical but still valuable',
      impact: 'MEDIUM'
    });
  }
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    competition_ratio: competitionRatio,
    games_released: gamesReleased,
    hits,
    winner_take_all: genre.winner_take_all || false,
    insights,
    warnings,
    rating: getScoreRating(score)
  };
}

function getScoreRating(score) {
  if (score >= 80) return { label: 'EXCELLENT', color: 'green', emoji: '🟢' };
  if (score >= 65) return { label: 'GOOD', color: 'lightgreen', emoji: '🟡' };
  if (score >= 50) return { label: 'MODERATE', color: 'yellow', emoji: '🟡' };
  if (score >= 35) return { label: 'RISKY', color: 'orange', emoji: '🟠' };
  return { label: 'HIGH RISK', color: 'red', emoji: '🔴' };
}

export default { analyzeMarketSize, analyzeCompetition };
