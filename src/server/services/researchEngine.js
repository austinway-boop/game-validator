/**
 * Research Engine V3
 * Orchestrates all data collectors to gather comprehensive game market research
 * 
 * Target: ~2500 data points per validation
 * Expected time: 20-30 minutes
 */

import { collectRAWGData } from './collectors/rawgCollector.js';
import { collectSteamData } from './collectors/steamCollector.js';
import { collectRedditData } from './collectors/redditCollector.js';
import { collectWebData } from './collectors/webSearchCollector.js';
import { collectYouTubeData } from './collectors/youtubeCollector.js';

const TARGET_DATA_POINTS = 2500;
const MIN_DATA_POINTS = 500;

export async function runResearch(input, progressCallback) {
  const startTime = Date.now();
  const { title, genre, description } = input;
  
  const log = (msg) => {
    console.log(`[RESEARCH ENGINE] ${msg}`);
    if (progressCallback) {
      progressCallback({
        type: 'log',
        message: msg,
        timestamp: new Date().toISOString(),
        elapsed: Math.round((Date.now() - startTime) / 1000)
      });
    }
  };

  log(`Starting comprehensive research for: "${title}" (${genre})`);
  log(`Target: ${TARGET_DATA_POINTS} data points, estimated time: 20-30 minutes`);

  // Track progress across all collectors
  const progress = {
    rawg: { status: 'pending', count: 0 },
    steam: { status: 'pending', count: 0 },
    reddit: { status: 'pending', count: 0 },
    web: { status: 'pending', count: 0 },
    youtube: { status: 'pending', count: 0 }
  };

  const updateProgress = (source, data) => {
    const sourceKey = source.toLowerCase().replace(' ', '');
    if (progress[sourceKey]) {
      progress[sourceKey].count = data.count || 0;
      progress[sourceKey].status = 'running';
    }
    
    const totalCount = Object.values(progress).reduce((sum, p) => sum + p.count, 0);
    
    if (progressCallback) {
      progressCallback({
        type: 'progress',
        source: source,
        message: data.message,
        sourceCount: data.count,
        totalCount: totalCount,
        target: TARGET_DATA_POINTS,
        progress: Math.round((totalCount / TARGET_DATA_POINTS) * 100),
        elapsed: Math.round((Date.now() - startTime) / 1000)
      });
    }
  };

  // Create progress callbacks for each collector
  const createProgressHandler = (source) => (data) => {
    updateProgress(source, data);
  };

  // Safe collector wrapper
  const safeCollect = async (name, collectFn) => {
    const key = name.toLowerCase();
    try {
      progress[key].status = 'running';
      log(`Starting ${name} collection...`);
      const result = await collectFn();
      progress[key].status = 'complete';
      progress[key].count = result?.count || 0;
      log(`${name} collection complete: ${result?.count || 0} data points`);
      return result;
    } catch (error) {
      log(`${name} collection failed: ${error.message}`);
      progress[key].status = 'failed';
      progress[key].error = error.message;
      return { source: name, dataPoints: [], count: 0, error: error.message, timestamp: new Date().toISOString() };
    }
  };

  // Run all collectors in parallel with error handling
  log('Launching all data collectors in parallel...');

  let collectionResults;
  try {
    collectionResults = await Promise.allSettled([
      safeCollect('rawg', () => collectRAWGData(title, genre, description, createProgressHandler('RAWG'))),
      safeCollect('steam', () => collectSteamData(title, genre, description, createProgressHandler('Steam'))),
      safeCollect('reddit', () => collectRedditData(title, genre, description, createProgressHandler('Reddit'))),
      safeCollect('web', () => collectWebData(title, genre, description, createProgressHandler('Web'))),
      safeCollect('youtube', () => collectYouTubeData(title, genre, description, createProgressHandler('YouTube')))
    ]);
  } catch (error) {
    log(`Critical error during collection: ${error.message}`);
    collectionResults = [];
  }

  // Aggregate all results
  log('Aggregating research data...');
  
  const allDataPoints = [];
  const collectorStats = {};
  
  const collectorNames = ['RAWG', 'Steam', 'Reddit', 'Web', 'YouTube'];
  
  for (let i = 0; i < collectionResults.length; i++) {
    const result = collectionResults[i];
    const collectorName = collectorNames[i];
    
    if (result.status === 'fulfilled' && result.value) {
      const data = result.value;
      if (data.dataPoints && Array.isArray(data.dataPoints)) {
        allDataPoints.push(...data.dataPoints);
      }
      collectorStats[collectorName] = {
        status: data.error ? 'failed' : 'success',
        count: data.count || 0,
        timestamp: data.timestamp,
        error: data.error
      };
    } else {
      collectorStats[collectorName] = {
        status: 'failed',
        error: result.reason?.message || 'Unknown error',
        count: 0
      };
      log(`Warning: ${collectorName} collector failed: ${result.reason?.message || 'Unknown error'}`);
    }
  }

  const totalDataPoints = allDataPoints.length;
  const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
  const elapsedMinutes = Math.round(elapsedSeconds / 60 * 10) / 10;

  log(`Research complete!`);
  log(`Total data points collected: ${totalDataPoints}`);
  log(`Time elapsed: ${elapsedMinutes} minutes`);
  if (elapsedSeconds > 0) {
    log(`Data points per minute: ${Math.round(totalDataPoints / (elapsedSeconds / 60))}`);
  }

  // Build research summary
  const researchSummary = buildResearchSummary(allDataPoints, collectorStats, input);

  return {
    input,
    timestamp: new Date().toISOString(),
    duration: {
      seconds: elapsedSeconds,
      minutes: elapsedMinutes,
      formatted: formatDuration(elapsedSeconds)
    },
    dataCollection: {
      totalDataPoints,
      target: TARGET_DATA_POINTS,
      percentOfTarget: Math.round((totalDataPoints / TARGET_DATA_POINTS) * 100),
      breakdown: collectorStats
    },
    rawData: allDataPoints,
    summary: researchSummary
  };
}

function buildResearchSummary(dataPoints, collectorStats, input) {
  // Categorize data points
  const gameData = dataPoints.filter(dp => 
    dp.type?.includes('game') || dp.type?.includes('similar') || dp.type?.includes('genre')
  );
  
  const reviewData = dataPoints.filter(dp => 
    dp.type?.includes('review') || dp.type?.includes('steam_reviews')
  );
  
  const communityData = dataPoints.filter(dp => 
    dp.source?.includes('Reddit') || dp.type?.includes('discussion')
  );
  
  const mediaData = dataPoints.filter(dp => 
    dp.source?.includes('YouTube') || dp.type?.includes('video')
  );
  
  const marketData = dataPoints.filter(dp => 
    dp.type?.includes('market') || dp.type?.includes('stats') || dp.type?.includes('analysis')
  );

  // Extract similar games
  const similarGames = extractSimilarGames(gameData);
  
  // Extract market statistics
  const marketStats = extractMarketStats(dataPoints);
  
  // Extract community sentiment
  const communitySentiment = extractCommunitySentiment(communityData);
  
  // Extract trending topics
  const trendingTopics = extractTrendingTopics(dataPoints);
  
  // Calculate competitive analysis
  const competitiveAnalysis = analyzeCompetition(similarGames, input);

  return {
    categories: {
      games: gameData.length,
      reviews: reviewData.length,
      community: communityData.length,
      media: mediaData.length,
      market: marketData.length
    },
    similarGames: similarGames.slice(0, 30),
    marketStatistics: marketStats,
    communitySentiment,
    trendingTopics,
    competitiveAnalysis,
    sources: Object.keys(collectorStats).map(name => ({
      name,
      ...collectorStats[name]
    }))
  };
}

function extractSimilarGames(gameData) {
  const games = new Map();
  
  for (const dp of gameData) {
    const data = dp.data;
    if (!data?.name) continue;
    
    const key = data.name.toLowerCase();
    
    if (!games.has(key)) {
      games.set(key, {
        name: data.name,
        rating: data.rating,
        ratingsCount: data.ratings_count || data.positive,
        metacritic: data.metacritic,
        released: data.released,
        genres: data.genres || [],
        tags: data.tags || [],
        positive: data.positive,
        negative: data.negative,
        owners: data.owners,
        price: data.price,
        source: dp.source
      });
    } else {
      // Merge data
      const existing = games.get(key);
      if (data.rating && !existing.rating) existing.rating = data.rating;
      if (data.metacritic && !existing.metacritic) existing.metacritic = data.metacritic;
      if (data.positive && !existing.positive) existing.positive = data.positive;
      if (data.price && !existing.price) existing.price = data.price;
    }
  }
  
  // Sort by popularity (ratings count / positive reviews)
  return Array.from(games.values())
    .sort((a, b) => (b.ratingsCount || b.positive || 0) - (a.ratingsCount || a.positive || 0));
}

function extractMarketStats(dataPoints) {
  // Find price data
  const prices = dataPoints
    .filter(dp => dp.data?.price !== undefined && dp.data.price > 0)
    .map(dp => dp.data.price);
  
  // Find review counts
  const reviews = dataPoints
    .filter(dp => (dp.data?.positive || dp.data?.ratings_count))
    .map(dp => dp.data.positive || dp.data.ratings_count);

  return {
    gamesAnalyzed: new Set(dataPoints.filter(dp => dp.data?.name).map(dp => dp.data.name)).size,
    priceRange: prices.length > 0 ? {
      min: Math.min(...prices) / 100,
      max: Math.max(...prices) / 100,
      average: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) / 100,
      median: prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)] / 100
    } : null,
    reviewRange: reviews.length > 0 ? {
      min: Math.min(...reviews),
      max: Math.max(...reviews),
      average: Math.round(reviews.reduce((a, b) => a + b, 0) / reviews.length),
      median: reviews.sort((a, b) => a - b)[Math.floor(reviews.length / 2)]
    } : null
  };
}

function extractCommunitySentiment(communityData) {
  const scores = communityData
    .filter(dp => dp.data?.score !== undefined)
    .map(dp => dp.data.score);
  
  const comments = communityData
    .filter(dp => dp.data?.num_comments !== undefined)
    .map(dp => dp.data.num_comments);

  const topics = {};
  for (const dp of communityData) {
    const title = (dp.data?.title || '').toLowerCase();
    const words = title.split(/\W+/).filter(w => w.length > 4);
    for (const word of words) {
      topics[word] = (topics[word] || 0) + 1;
    }
  }

  return {
    totalDiscussions: communityData.length,
    averageScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    averageComments: comments.length > 0 ? Math.round(comments.reduce((a, b) => a + b, 0) / comments.length) : 0,
    hotTopics: Object.entries(topics)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([topic, count]) => ({ topic, mentions: count }))
  };
}

function extractTrendingTopics(dataPoints) {
  const allTopics = {};
  
  for (const dp of dataPoints) {
    // Extract from titles
    const title = dp.data?.title || dp.data?.name || '';
    const words = title.toLowerCase().split(/\W+/).filter(w => w.length > 4);
    
    for (const word of words) {
      allTopics[word] = (allTopics[word] || 0) + 1;
    }
    
    // Extract from tags
    const tags = dp.data?.tags || [];
    for (const tag of tags) {
      const tagName = typeof tag === 'string' ? tag : tag.name;
      if (tagName) {
        allTopics[tagName.toLowerCase()] = (allTopics[tagName.toLowerCase()] || 0) + 1;
      }
    }
  }

  return Object.entries(allTopics)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 50)
    .map(([topic, count]) => ({ topic, frequency: count }));
}

function analyzeCompetition(similarGames, input) {
  if (similarGames.length === 0) {
    return {
      competitionLevel: 'Unknown',
      topCompetitors: [],
      marketGap: 'Insufficient data',
      totalSimilarGames: 0,
      averageRating: 0,
      averageReviews: 0
    };
  }

  // Calculate competition metrics
  const avgRating = similarGames.reduce((sum, g) => sum + (g.rating || 0), 0) / similarGames.length;
  const avgReviews = similarGames.reduce((sum, g) => sum + (g.ratingsCount || g.positive || 0), 0) / similarGames.length;
  
  const topCompetitors = similarGames
    .filter(g => (g.ratingsCount || g.positive || 0) > avgReviews)
    .slice(0, 10)
    .map(g => ({
      name: g.name,
      rating: g.rating,
      reviews: g.ratingsCount || g.positive,
      metacritic: g.metacritic
    }));

  // Determine competition level
  let competitionLevel;
  if (similarGames.length > 100 && avgReviews > 1000) {
    competitionLevel = 'Very High';
  } else if (similarGames.length > 50 && avgReviews > 500) {
    competitionLevel = 'High';
  } else if (similarGames.length > 20 && avgReviews > 100) {
    competitionLevel = 'Moderate';
  } else {
    competitionLevel = 'Low';
  }

  return {
    competitionLevel,
    totalSimilarGames: similarGames.length,
    averageRating: Math.round(avgRating * 10) / 10,
    averageReviews: Math.round(avgReviews),
    topCompetitors,
    marketOpportunity: competitionLevel === 'Low' || competitionLevel === 'Moderate' 
      ? 'Market has room for quality entries'
      : 'Market is crowded - differentiation critical'
  };
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default { runResearch };
