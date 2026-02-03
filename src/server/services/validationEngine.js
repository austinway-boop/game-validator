import { analyzeGenre, getGreatConjunctionGenres } from './genreAnalyzer.js';
import { analyzeMarketSize, analyzeCompetition } from './marketAnalyzer.js';
import { analyzeGameConcept, quickConceptCheck } from './conceptAnalyzer.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const benchmarks = JSON.parse(readFileSync(join(__dirname, '../data/benchmarks.json'), 'utf-8'));

export async function runFullValidation(input) {
  const {
    title,
    genre,
    secondaryGenre,
    description,
    platform = 'steam',
    features = [],
    teamSize = 1,
    devTimeMonths = 12,
    budget = 0,
    pricePoint = 15
  } = input;
  
  // CRITICAL: First analyze the CONCEPT QUALITY using LLM
  // This catches "obviously bad" game ideas that would pass market-only validation
  console.log('Analyzing game concept quality...');
  const conceptAnalysis = await analyzeGameConcept({ title, genre, description, features });
  
  // Quick sanity check for instant-fail concepts
  const quickCheck = quickConceptCheck({ title, description });
  
  // Run market analysis modules
  const genreAnalysis = analyzeGenre(genre, secondaryGenre);
  const marketAnalysis = analyzeMarketSize(genre, platform, pricePoint);
  const competitionAnalysis = analyzeCompetition(genre, description);
  const viralAnalysis = analyzeViralPotential(features, genre, platform);
  const devRiskAnalysis = analyzeDevelopmentRisk(genre, teamSize, devTimeMonths, budget);
  const monetizationAnalysis = analyzeMonetization(pricePoint, platform, genre);
  const streamabilityAnalysis = analyzeStreamability(features, genre);
  
  // NEW WEIGHTS: Concept quality is now the PRIMARY factor (40%)
  // Market factors matter less if the game concept is bad
  const weights = {
    concept: 0.40,      // GAME QUALITY IS PARAMOUNT
    genre: 0.15,        // Reduced from 0.25
    market: 0.10,       // Reduced from 0.15
    competition: 0.10,  // Reduced from 0.15
    viral: 0.10,        // Reduced from 0.15
    devRisk: 0.05,      // Reduced from 0.10
    monetization: 0.05, // Reduced from 0.10
    streamability: 0.05 // Reduced from 0.10
  };
  
  // Calculate base score
  let overallScore = Math.round(
    conceptAnalysis.conceptScore * weights.concept +
    genreAnalysis.score * weights.genre +
    marketAnalysis.score * weights.market +
    competitionAnalysis.score * weights.competition +
    viralAnalysis.score * weights.viral +
    devRiskAnalysis.score * weights.devRisk +
    monetizationAnalysis.score * weights.monetization +
    streamabilityAnalysis.score * weights.streamability
  );
  
  // Apply quick check penalty for obviously bad concepts
  if (quickCheck.triggered) {
    overallScore = Math.max(10, overallScore - quickCheck.penalty);
    console.log(`Quick check triggered: ${quickCheck.reason}, penalty: -${quickCheck.penalty}`);
  }
  
  // Cap score if concept quality is very low (bad game = bad score, regardless of market)
  if (conceptAnalysis.conceptScore < 30) {
    overallScore = Math.min(overallScore, 35);
    console.log('Concept score very low, capping overall score');
  }
  
  // Build concept insights
  const conceptInsights = [];
  if (conceptAnalysis.dimensions?.coreLoop) {
    conceptInsights.push({
      type: conceptAnalysis.dimensions.coreLoop.score >= 60 ? 'positive' : 'warning',
      message: `Core Loop Quality: ${conceptAnalysis.dimensions.coreLoop.score}/100 - ${conceptAnalysis.dimensions.coreLoop.reasoning?.substring(0, 100) || 'LLM analysis'}`,
      impact: 'CRITICAL'
    });
  }
  if (conceptAnalysis.overallQuality) {
    conceptInsights.push({
      type: 'info',
      message: `Concept Quality Assessment: ${conceptAnalysis.overallQuality.score}/100`,
      impact: 'HIGH'
    });
  }
  
  // Build concept warnings
  const conceptWarnings = [];
  if (conceptAnalysis.redFlags && conceptAnalysis.redFlags.length > 0) {
    conceptAnalysis.redFlags.forEach(flag => {
      conceptWarnings.push({
        type: 'critical',
        message: `🚨 CONCEPT RED FLAG: ${flag}`,
        impact: 'CRITICAL'
      });
    });
  }
  if (quickCheck.triggered) {
    conceptWarnings.push({
      type: 'critical',
      message: `⛔ FUNDAMENTAL ISSUE: ${quickCheck.reason}`,
      impact: 'CRITICAL'
    });
  }
  if (conceptAnalysis.conceptScore < 40) {
    conceptWarnings.push({
      type: 'critical',
      message: `⚠️ LOW CONCEPT QUALITY (${conceptAnalysis.conceptScore}/100): This game idea has fundamental design issues that market conditions cannot fix.`,
      impact: 'CRITICAL'
    });
  }
  
  // Collect all insights and warnings
  const allInsights = [
    ...conceptInsights,
    ...genreAnalysis.insights,
    ...marketAnalysis.insights,
    ...competitionAnalysis.insights,
    ...viralAnalysis.insights,
    ...devRiskAnalysis.insights,
    ...monetizationAnalysis.insights,
    ...streamabilityAnalysis.insights
  ];
  
  const allWarnings = [
    ...conceptWarnings,
    ...genreAnalysis.warnings,
    ...marketAnalysis.warnings,
    ...competitionAnalysis.warnings,
    ...viralAnalysis.warnings,
    ...devRiskAnalysis.warnings,
    ...monetizationAnalysis.warnings,
    ...streamabilityAnalysis.warnings
  ];
  
  const allOpportunities = [
    ...genreAnalysis.opportunities || [],
    ...viralAnalysis.opportunities || [],
    ...streamabilityAnalysis.opportunities || []
  ];
  
  // Generate recommendations including concept suggestions
  const recommendations = generateRecommendations(
    overallScore,
    genreAnalysis,
    marketAnalysis,
    viralAnalysis,
    devRiskAnalysis,
    conceptAnalysis
  );
  
  // Generate pivot suggestions if score is low
  const pivotSuggestions = overallScore < 50 
    ? generatePivotSuggestions(genre, features, description)
    : [];
  
  return {
    title,
    timestamp: new Date().toISOString(),
    
    overallScore,
    rating: getOverallRating(overallScore),
    
    // Concept quality is now the FIRST and MOST IMPORTANT dimension
    dimensions: {
      concept: { score: conceptAnalysis.conceptScore, weight: weights.concept, critical: true },
      genre: { score: genreAnalysis.score, weight: weights.genre },
      market: { score: marketAnalysis.score, weight: weights.market },
      competition: { score: competitionAnalysis.score, weight: weights.competition },
      viral: { score: viralAnalysis.score, weight: weights.viral },
      devRisk: { score: devRiskAnalysis.score, weight: weights.devRisk },
      monetization: { score: monetizationAnalysis.score, weight: weights.monetization },
      streamability: { score: streamabilityAnalysis.score, weight: weights.streamability }
    },
    
    analysis: {
      concept: {
        score: conceptAnalysis.conceptScore,
        verdict: conceptAnalysis.verdict,
        redFlags: conceptAnalysis.redFlags,
        suggestions: conceptAnalysis.suggestions,
        dimensions: conceptAnalysis.dimensions,
        overallQuality: conceptAnalysis.overallQuality
      },
      genre: genreAnalysis,
      market: marketAnalysis,
      competition: competitionAnalysis,
      viral: viralAnalysis,
      devRisk: devRiskAnalysis,
      monetization: monetizationAnalysis,
      streamability: streamabilityAnalysis
    },
    
    summary: {
      topInsights: allInsights
        .filter(i => i.impact === 'HIGH' || i.impact === 'CRITICAL')
        .slice(0, 5),
      criticalWarnings: allWarnings
        .filter(w => w.impact === 'HIGH' || w.impact === 'CRITICAL')
        .slice(0, 5),
      opportunities: allOpportunities.slice(0, 3)
    },
    
    recommendations,
    pivotSuggestions,
    
    verdict: generateVerdict(overallScore, allWarnings, allOpportunities, conceptAnalysis.conceptScore),
    
    metadata: {
      input,
      analysisVersion: '1.0.0',
      dataLastUpdated: '2026-02-02'
    }
  };
}

function analyzeViralPotential(features, genreKey, platform) {
  let score = 50;
  const insights = [];
  const warnings = [];
  const opportunities = [];
  
  const featureLower = features.map(f => f.toLowerCase()).join(' ');
  
  // High viral features
  const highViralFeatures = [
    { keyword: 'multiplayer', boost: 20, message: '🔥 Multiplayer - high viral coefficient' },
    { keyword: 'co-op', boost: 20, message: '🔥 Co-op - streamer and friend group appeal' },
    { keyword: 'coop', boost: 20, message: '🔥 Co-op - streamer and friend group appeal' },
    { keyword: 'horror', boost: 15, message: '👻 Horror - highly streamable, reaction content' },
    { keyword: 'funny', boost: 15, message: '😂 Comedy elements - clip-worthy moments' },
    { keyword: 'chaos', boost: 15, message: '🎪 Chaos - creates memorable moments' },
    { keyword: 'competitive', boost: 10, message: '🏆 Competitive - esports and tournament potential' },
    { keyword: 'roguelike', boost: 10, message: '🎲 Roguelike - high replayability, run variety' },
    { keyword: 'procedural', boost: 10, message: '🔄 Procedural - endless content generation' }
  ];
  
  // Low viral features
  const lowViralFeatures = [
    { keyword: 'single player', penalty: -10, message: 'Single-player only reduces viral coefficient' },
    { keyword: 'story-heavy', penalty: -5, message: 'Story-heavy games harder to stream (spoilers)' },
    { keyword: 'slow paced', penalty: -10, message: 'Slow pacing reduces clip potential' },
    { keyword: 'text heavy', penalty: -10, message: 'Text-heavy games less watchable' },
    { keyword: 'puzzle', penalty: -5, message: 'Puzzle solutions reduce rewatch value' }
  ];
  
  highViralFeatures.forEach(feature => {
    if (featureLower.includes(feature.keyword)) {
      score += feature.boost;
      insights.push({
        type: 'positive',
        message: feature.message,
        impact: 'HIGH'
      });
    }
  });
  
  lowViralFeatures.forEach(feature => {
    if (featureLower.includes(feature.keyword)) {
      score += feature.penalty;
      warnings.push({
        type: 'warning',
        message: feature.message,
        impact: 'MEDIUM'
      });
    }
  });
  
  // Great Conjunction bonus
  const conjunctions = getGreatConjunctionGenres();
  const inConjunction = conjunctions.some(c => 
    c.name.toLowerCase().includes(genreKey.split('_')[0])
  );
  
  if (inConjunction) {
    score += 15;
    opportunities.push({
      type: 'opportunity',
      message: '🔥 Genre is in "Great Conjunction" - viral success more likely',
      impact: 'HIGH'
    });
  }
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    insights,
    warnings,
    opportunities,
    rating: getScoreRating(score)
  };
}

function analyzeDevelopmentRisk(genreKey, teamSize, devTimeMonths, budget) {
  let score = 50;
  const insights = [];
  const warnings = [];
  
  // Dev time risk
  const devTimeBenchmarks = benchmarks.development_benchmarks.rapid_release_targets;
  
  if (devTimeMonths <= 6) {
    score += 20;
    insights.push({
      type: 'positive',
      message: `✅ ${devTimeMonths} months - Fast release reduces risk significantly`,
      impact: 'HIGH'
    });
  } else if (devTimeMonths <= 12) {
    score += 10;
    insights.push({
      type: 'positive',
      message: `${devTimeMonths} months - Reasonable timeline`,
      impact: 'MEDIUM'
    });
  } else if (devTimeMonths <= 24) {
    insights.push({
      type: 'neutral',
      message: `${devTimeMonths} months - Extended timeline, ensure market validation`,
      impact: 'MEDIUM'
    });
  } else {
    score -= 20;
    warnings.push({
      type: 'critical',
      message: `⚠️ ${devTimeMonths} months is very long - Multi-year first games have 95% failure rate`,
      impact: 'CRITICAL'
    });
  }
  
  // Team size check
  if (teamSize === 1) {
    insights.push({
      type: 'info',
      message: 'Solo dev - Consider genres with lower content requirements (idle, horror, survivor-like)',
      impact: 'MEDIUM'
    });
    
    // High team requirement genres warning
    const highTeamGenres = ['rpg', 'open_world', 'mmo', '3d_platformer'];
    if (highTeamGenres.some(g => genreKey.includes(g))) {
      score -= 15;
      warnings.push({
        type: 'warning',
        message: 'Genre typically requires larger team for quality bar',
        impact: 'HIGH'
      });
    }
  } else if (teamSize <= 3) {
    insights.push({
      type: 'positive',
      message: 'Small team - Good for most indie genres',
      impact: 'MEDIUM'
    });
    score += 5;
  }
  
  // First game warning
  insights.push({
    type: 'info',
    message: '💡 Tip: 75% of Steam studios release only 1 game then die. Make this learnable, not "perfect"',
    impact: 'HIGH'
  });
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    insights,
    warnings,
    rating: getScoreRating(score)
  };
}

function analyzeMonetization(pricePoint, platform, genreKey) {
  let score = 50;
  const insights = [];
  const warnings = [];
  
  const price = parseFloat(pricePoint) || 15;
  
  // Wishlist conversion estimates
  const conversionRates = benchmarks.wishlist_benchmarks.conversion_rates;
  
  insights.push({
    type: 'info',
    message: 'Expected wishlist conversion rates:',
    impact: 'MEDIUM',
    details: {
      under5k: `${conversionRates.bronze.conversion * 100}%`,
      '5k-40k': `${conversionRates.silver.conversion * 100}%`,
      '40k-100k': `${conversionRates.gold.conversion * 100}%`,
      over100k: `${conversionRates.diamond.conversion * 100}%`
    }
  });
  
  // Revenue estimation
  const reviewsMultiplier = benchmarks.revenue_multipliers.reviews_to_revenue.typical;
  
  insights.push({
    type: 'info',
    message: `Revenue formula: reviews × price × ${reviewsMultiplier} = estimated gross`,
    impact: 'MEDIUM'
  });
  
  // Example projections
  const projections = {
    '100_reviews': 100 * price * reviewsMultiplier,
    '500_reviews': 500 * price * reviewsMultiplier,
    '1000_reviews': 1000 * price * reviewsMultiplier,
    '5000_reviews': 5000 * price * reviewsMultiplier
  };
  
  insights.push({
    type: 'info',
    message: 'Revenue projections by review count:',
    impact: 'HIGH',
    details: {
      '100 reviews': `$${(projections['100_reviews'] / 1000).toFixed(0)}K`,
      '500 reviews': `$${(projections['500_reviews'] / 1000).toFixed(0)}K`,
      '1000 reviews': `$${(projections['1000_reviews'] / 1000).toFixed(0)}K (success threshold)`,
      '5000 reviews': `$${(projections['5000_reviews'] / 1000).toFixed(0)}K (hit)`
    }
  });
  
  // Price zone analysis (already handled in market analyzer but add summary)
  if (price <= 4.99) {
    score += 15;
    insights.push({
      type: 'positive',
      message: '💰 Impulse price zone - optimized for viral spread',
      impact: 'HIGH'
    });
  } else if (price >= 10 && price <= 25) {
    score -= 10;
    warnings.push({
      type: 'warning',
      message: '⚠️ Price in "uncanny valley" - consider adjusting',
      impact: 'HIGH'
    });
  }
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    projections,
    insights,
    warnings,
    rating: getScoreRating(score)
  };
}

function analyzeStreamability(features, genreKey) {
  let score = 50;
  const insights = [];
  const warnings = [];
  const opportunities = [];
  
  const featureLower = features.map(f => f.toLowerCase()).join(' ');
  
  // Streamability factors
  const positiveFactors = [
    { check: () => featureLower.includes('multiplayer') || featureLower.includes('co-op'), boost: 20, message: 'Multiplayer/Co-op is prime streaming content' },
    { check: () => featureLower.includes('horror'), boost: 15, message: 'Horror = reaction content gold' },
    { check: () => featureLower.includes('funny') || featureLower.includes('silly'), boost: 15, message: 'Comedy creates shareable moments' },
    { check: () => featureLower.includes('competitive'), boost: 10, message: 'Competitive = tournament streaming potential' },
    { check: () => featureLower.includes('roguelike'), boost: 10, message: 'Roguelikes = endless unique runs' },
    { check: () => genreKey.includes('friend_slop'), boost: 20, message: '🎮 Friend-slop = streaming category goldmine' }
  ];
  
  const negativeFactor = [
    { check: () => featureLower.includes('story') && featureLower.includes('heavy'), penalty: -10, message: 'Heavy story = spoiler concerns for streamers' },
    { check: () => featureLower.includes('single player') && !featureLower.includes('horror'), penalty: -5, message: 'Single-player non-horror is less streamable' }
  ];
  
  positiveFactors.forEach(factor => {
    if (factor.check()) {
      score += factor.boost;
      insights.push({
        type: 'positive',
        message: factor.message,
        impact: 'HIGH'
      });
    }
  });
  
  negativeFactor.forEach(factor => {
    if (factor.check()) {
      score += factor.penalty;
      warnings.push({
        type: 'warning',
        message: factor.message,
        impact: 'MEDIUM'
      });
    }
  });
  
  // Capsule art difficulty
  const easyArtGenres = ['horror', 'idle'];
  const hardArtGenres = ['rpg', 'simulation', 'strategy'];
  
  if (easyArtGenres.some(g => genreKey.includes(g))) {
    insights.push({
      type: 'positive',
      message: 'Capsule art should be straightforward (monster/icon + simple background)',
      impact: 'MEDIUM'
    });
  }
  
  if (hardArtGenres.some(g => genreKey.includes(g))) {
    warnings.push({
      type: 'info',
      message: 'Genre may require more complex capsule art - budget accordingly',
      impact: 'LOW'
    });
  }
  
  score = Math.max(0, Math.min(100, score));
  
  return {
    score,
    insights,
    warnings,
    opportunities,
    rating: getScoreRating(score)
  };
}

function generateRecommendations(score, genreAnalysis, marketAnalysis, viralAnalysis, devRiskAnalysis, conceptAnalysis = {}) {
  const recommendations = [];
  
  // FIRST: Concept-based recommendations (most important)
  if (conceptAnalysis.conceptScore < 40) {
    recommendations.push({
      priority: 'CRITICAL',
      action: 'RETHINK YOUR CORE GAMEPLAY',
      message: 'Your game concept has fundamental issues. Before worrying about market, make sure players will actually enjoy playing.',
      timeframe: 'Immediate'
    });
    
    if (conceptAnalysis.suggestions && conceptAnalysis.suggestions.length > 0) {
      conceptAnalysis.suggestions.forEach(suggestion => {
        recommendations.push({
          priority: 'HIGH',
          action: 'Concept Improvement',
          message: suggestion,
          timeframe: 'Before development'
        });
      });
    }
  } else if (conceptAnalysis.conceptScore < 60) {
    recommendations.push({
      priority: 'HIGH',
      action: 'STRENGTHEN CORE LOOP',
      message: 'Your concept is okay but needs more depth. Add meaningful player choices, progression, or skill elements.',
      timeframe: 'Design phase'
    });
  }
  
  if (conceptAnalysis.redFlags && conceptAnalysis.redFlags.length > 0) {
    recommendations.push({
      priority: 'CRITICAL',
      action: 'ADDRESS RED FLAGS',
      message: `Critical issues: ${conceptAnalysis.redFlags.slice(0, 2).join('; ')}`,
      timeframe: 'Before development'
    });
  }
  
  // Score-based recommendations
  if (score >= 70 && conceptAnalysis.conceptScore >= 60) {
    recommendations.push({
      priority: 'HIGH',
      action: 'PROCEED WITH CONFIDENCE',
      message: 'Strong validation signals. Focus on rapid execution.',
      timeframe: 'Immediate'
    });
    recommendations.push({
      priority: 'HIGH',
      action: 'Build playable prototype in 2-4 weeks',
      message: 'Test core loop before adding content',
      timeframe: '2-4 weeks'
    });
  } else if (score >= 50) {
    recommendations.push({
      priority: 'MEDIUM',
      action: 'PROCEED WITH VALIDATION',
      message: 'Viable concept but needs market testing before full commitment',
      timeframe: 'Immediate'
    });
    recommendations.push({
      priority: 'HIGH',
      action: 'Release itch.io demo within 4 weeks',
      message: 'Get real player feedback before scaling development',
      timeframe: '4 weeks'
    });
  } else {
    recommendations.push({
      priority: 'HIGH',
      action: 'CONSIDER PIVOT',
      message: 'Current concept has significant risks. Review pivot suggestions.',
      timeframe: 'Immediate'
    });
  }
  
  // Specific recommendations based on analysis
  if (genreAnalysis.great_conjunction) {
    recommendations.push({
      priority: 'HIGH',
      action: 'SPEED IS CRITICAL',
      message: 'Great Conjunction window is open but will close. Ship fast.',
      timeframe: 'Next 6-12 months'
    });
  }
  
  if (viralAnalysis.score < 50) {
    recommendations.push({
      priority: 'MEDIUM',
      action: 'Add viral mechanics',
      message: 'Consider adding: multiplayer mode, shareable moments, streamer appeal',
      timeframe: 'Design phase'
    });
  }
  
  if (devRiskAnalysis.score < 50) {
    recommendations.push({
      priority: 'HIGH',
      action: 'Reduce scope',
      message: 'Development risk is high. Cut features aggressively.',
      timeframe: 'Immediate'
    });
  }
  
  // Always add these
  recommendations.push({
    priority: 'HIGH',
    action: 'Create Steam Coming Soon page',
    message: 'Track organic wishlist velocity as validation metric',
    timeframe: 'After prototype'
  });
  
  recommendations.push({
    priority: 'MEDIUM',
    action: 'Participate in Steam Next Fest',
    message: 'Critical for discovery and streamer pickup',
    timeframe: 'When demo is ready'
  });
  
  return recommendations;
}

function generatePivotSuggestions(currentGenre, features, description) {
  const conjunctions = getGreatConjunctionGenres();
  
  const suggestions = [
    {
      pivot: 'Add multiplayer/co-op mode',
      rationale: 'Transform single-player concept into friend-slop for 10x viral potential',
      effort: 'MEDIUM',
      potential_uplift: '+30 points'
    },
    {
      pivot: 'Add horror elements',
      rationale: 'Horror has 3x success rate of most genres and accepts rough graphics',
      effort: 'LOW',
      potential_uplift: '+25 points'
    },
    {
      pivot: 'Reduce scope to 3-month project',
      rationale: 'Rapid release beats perfectionism. Ship, learn, iterate.',
      effort: 'HIGH (cutting features)',
      potential_uplift: '+20 points'
    }
  ];
  
  // Add genre-specific pivots
  conjunctions.forEach(conj => {
    suggestions.push({
      pivot: `Pivot to ${conj.name}`,
      rationale: `Currently in Great Conjunction with ${conj.opportunity_score}% opportunity score`,
      effort: 'VARIES',
      potential_uplift: `+${Math.round(conj.opportunity_score * 0.3)} points`
    });
  });
  
  return suggestions.slice(0, 5);
}

function generateVerdict(score, warnings, opportunities, conceptScore = 50) {
  const criticalWarnings = warnings.filter(w => w.impact === 'CRITICAL').length;
  const hasOpportunities = opportunities.length > 0;
  
  // CRITICAL: If concept quality is very low, always recommend against proceeding
  // A bad game in a hot market is still a bad game
  if (conceptScore < 30) {
    return {
      decision: 'DO NOT PROCEED',
      emoji: '🔴',
      message: 'Fundamental concept issues identified. The core game idea needs significant rework before considering market factors.',
      confidence: 'HIGH'
    };
  }
  
  if (conceptScore < 45) {
    return {
      decision: 'RETHINK CONCEPT',
      emoji: '🟠',
      message: 'Game concept has significant weaknesses. Even good market conditions cannot save a poorly designed game.',
      confidence: 'HIGH'
    };
  }
  
  // Only allow "GO" if concept is also good
  if (score >= 75 && criticalWarnings === 0 && conceptScore >= 60) {
    return {
      decision: 'GO',
      emoji: '🟢',
      message: 'Strong concept with good market fit. Proceed with development.',
      confidence: 'HIGH'
    };
  } else if (score >= 60 && criticalWarnings <= 1 && conceptScore >= 50) {
    return {
      decision: 'GO WITH CAUTION',
      emoji: '🟡',
      message: 'Viable concept. Address warnings and validate with demo before full commitment.',
      confidence: 'MEDIUM'
    };
  } else if (score >= 45 || hasOpportunities) {
    return {
      decision: 'PIVOT OR VALIDATE',
      emoji: '🟠',
      message: 'Significant risks identified. Consider pivot suggestions or do extensive validation.',
      confidence: 'LOW'
    };
  } else {
    return {
      decision: 'DO NOT PROCEED',
      emoji: '🔴',
      message: 'High risk of failure. Strongly recommend pivoting to different concept.',
      confidence: 'HIGH'
    };
  }
}

function getScoreRating(score) {
  if (score >= 80) return { label: 'EXCELLENT', color: 'green', emoji: '🟢' };
  if (score >= 65) return { label: 'GOOD', color: 'lightgreen', emoji: '🟡' };
  if (score >= 50) return { label: 'MODERATE', color: 'yellow', emoji: '🟡' };
  if (score >= 35) return { label: 'RISKY', color: 'orange', emoji: '🟠' };
  return { label: 'HIGH RISK', color: 'red', emoji: '🔴' };
}

function getOverallRating(score) {
  if (score >= 80) return { label: 'EXCELLENT OPPORTUNITY', color: '#22c55e', emoji: '🟢', description: 'Strong market fit and low risk' };
  if (score >= 65) return { label: 'GOOD OPPORTUNITY', color: '#84cc16', emoji: '🟡', description: 'Solid concept with manageable risks' };
  if (score >= 50) return { label: 'MODERATE RISK', color: '#eab308', emoji: '🟡', description: 'Proceed with caution and validation' };
  if (score >= 35) return { label: 'HIGH RISK', color: '#f97316', emoji: '🟠', description: 'Significant concerns - consider pivoting' };
  return { label: 'VERY HIGH RISK', color: '#ef4444', emoji: '🔴', description: 'Strongly recommend against proceeding' };
}

export default { runFullValidation };
