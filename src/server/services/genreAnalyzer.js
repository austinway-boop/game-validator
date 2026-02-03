import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const genreData = JSON.parse(readFileSync(join(__dirname, '../data/genreData.json'), 'utf-8'));
const greatConjunction = JSON.parse(readFileSync(join(__dirname, '../data/greatConjunction.json'), 'utf-8'));

export function analyzeGenre(genreKey, secondaryGenre = null) {
  const genre = genreData.genres[genreKey];
  
  if (!genre) {
    return {
      score: 0,
      valid: false,
      error: `Unknown genre: ${genreKey}`,
      suggestions: Object.keys(genreData.genres).slice(0, 10)
    };
  }
  
  let score = 50; // Base score
  const insights = [];
  const warnings = [];
  const opportunities = [];
  
  // Success Rate Analysis
  if (genre.success_rate >= 0.10) {
    score += 30;
    insights.push({
      type: 'positive',
      message: `Excellent success rate: ${(genre.success_rate * 100).toFixed(1)}%`,
      impact: 'HIGH'
    });
  } else if (genre.success_rate >= 0.03) {
    score += 15;
    insights.push({
      type: 'positive',
      message: `Above average success rate: ${(genre.success_rate * 100).toFixed(1)}%`,
      impact: 'MEDIUM'
    });
  } else if (genre.success_rate >= 0.01) {
    score += 0;
    insights.push({
      type: 'neutral',
      message: `Average success rate: ${(genre.success_rate * 100).toFixed(2)}%`,
      impact: 'MEDIUM'
    });
  } else {
    score -= 25;
    warnings.push({
      type: 'critical',
      message: `Very low success rate: ${(genre.success_rate * 100).toFixed(2)}% - Consider pivoting`,
      impact: 'CRITICAL'
    });
  }
  
  // Winner-take-all check
  if (genre.winner_take_all) {
    score -= 20;
    warnings.push({
      type: 'warning',
      message: 'Winner-take-all market - Only top games succeed, high risk for new entries',
      impact: 'HIGH'
    });
  }
  
  // Great Conjunction check
  if (genre.great_conjunction) {
    score += 25;
    opportunities.push({
      type: 'opportunity',
      message: `🔥 GREAT CONJUNCTION ACTIVE - Player demand exceeds supply! Window is open.`,
      impact: 'CRITICAL'
    });
    
    const conjunctionData = greatConjunction.active_conjunctions.find(
      c => c.name.toLowerCase().includes(genre.name.toLowerCase().split(' ')[0])
    );
    if (conjunctionData) {
      opportunities.push({
        type: 'opportunity',
        message: `Window remaining: ~${conjunctionData.window_remaining}`,
        impact: 'HIGH'
      });
    }
  }
  
  // Lifecycle phase analysis
  const lifecycleImpact = {
    'proto': { score: 30, message: 'Proto phase - Maximum opportunity, define the genre!' },
    'definer': { score: 20, message: 'Definer phase - Fast follow opportunity available' },
    'variant_window': { score: 15, message: 'Variant window - Good opportunity for differentiated takes' },
    'mature': { score: 0, message: 'Mature market - Need strong differentiation' },
    'oligopoly': { score: -15, message: 'Oligopoly phase - Window closing, quality bar very high' },
    'oversaturated': { score: -25, message: 'Oversaturated - Extremely difficult to break through' },
    'dead': { score: -30, message: 'Market essentially dead for new entries' },
    'evergreen': { score: 10, message: 'Evergreen genre - Consistent demand over time' },
    'niche': { score: 5, message: 'Niche market - Dedicated audience but limited scale' }
  };
  
  const lifecycle = lifecycleImpact[genre.lifecycle_phase] || { score: 0, message: '' };
  score += lifecycle.score;
  if (lifecycle.message) {
    insights.push({
      type: lifecycle.score >= 0 ? 'positive' : 'warning',
      message: lifecycle.message,
      impact: Math.abs(lifecycle.score) > 15 ? 'HIGH' : 'MEDIUM'
    });
  }
  
  // Trend analysis
  const trendImpact = {
    'rising_fast': { score: 20, message: '📈 Rapidly rising trend - Great timing!' },
    'rising': { score: 10, message: '📈 Rising trend' },
    'stable': { score: 0, message: 'Stable trend - Consistent market' },
    'consistently_strong': { score: 5, message: 'Consistently strong performer' },
    'declining': { score: -10, message: '📉 Declining trend - Consider implications' },
    'stagnant': { score: -5, message: 'Stagnant market growth' }
  };
  
  const trend = trendImpact[genre.trend] || { score: 0, message: '' };
  score += trend.score;
  if (trend.message) {
    insights.push({
      type: trend.score >= 0 ? 'positive' : 'warning',
      message: trend.message,
      impact: 'MEDIUM'
    });
  }
  
  // Warning check
  if (genre.warning) {
    warnings.push({
      type: 'critical',
      message: `⚠️ GENRE WARNING: This genre is in the "avoid" list. ${genre.notes}`,
      impact: 'CRITICAL'
    });
  }
  
  // Dev time reality check
  insights.push({
    type: 'info',
    message: `Typical dev time for this genre: ${genre.dev_time_typical}`,
    impact: 'MEDIUM'
  });
  
  insights.push({
    type: 'info',
    message: `Minimum team size recommended: ${genre.team_size_minimum}`,
    impact: 'MEDIUM'
  });
  
  // Revenue expectations
  insights.push({
    type: 'info',
    message: `Median revenue for successful games: $${genre.median_revenue?.toLocaleString() || 'Unknown'}`,
    impact: 'HIGH'
  });
  
  if (genre.p90_revenue) {
    insights.push({
      type: 'info',
      message: `Top 10% revenue potential: $${genre.p90_revenue.toLocaleString()}`,
      impact: 'MEDIUM'
    });
  }
  
  // Normalize score
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    valid: true,
    genre: genre.name,
    genreKey,
    success_rate: genre.success_rate,
    success_rate_display: `${(genre.success_rate * 100).toFixed(2)}%`,
    games_released: genre.games_released_2025,
    hits: genre.hits_2025,
    median_revenue: genre.median_revenue,
    trend: genre.trend,
    lifecycle_phase: genre.lifecycle_phase,
    great_conjunction: genre.great_conjunction || false,
    recommended: genre.recommended,
    dev_time: genre.dev_time_typical,
    team_size_min: genre.team_size_minimum,
    examples: genre.examples,
    notes: genre.notes,
    insights,
    warnings,
    opportunities,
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

export function getAllGenres() {
  return Object.entries(genreData.genres).map(([key, genre]) => ({
    key,
    name: genre.name,
    success_rate: genre.success_rate,
    success_rate_display: `${(genre.success_rate * 100).toFixed(2)}%`,
    trend: genre.trend,
    recommended: genre.recommended,
    great_conjunction: genre.great_conjunction || false,
    warning: genre.warning || false
  })).sort((a, b) => b.success_rate - a.success_rate);
}

export function getGreatConjunctionGenres() {
  return greatConjunction.active_conjunctions;
}

export function getAvoidGenres() {
  return genreData.avoid_genres.map(key => ({
    key,
    ...genreData.genres[key]
  }));
}

export default { analyzeGenre, getAllGenres, getGreatConjunctionGenres, getAvoidGenres };
