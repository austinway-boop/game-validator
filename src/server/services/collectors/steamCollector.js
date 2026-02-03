/**
 * Steam Data Collector
 * Uses Steam's public APIs and web scraping for:
 * - Game search and details
 * - Reviews and ratings
 * - Player counts
 * - Tags and categories
 * - Price history
 */

const STEAM_STORE_API = 'https://store.steampowered.com/api';
const STEAM_SPY_API = 'https://steamspy.com/api.php';

async function fetchWithRetry(url, retries = 3, options = {}) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          ...options.headers
        }
      });
      
      if (!response.ok) {
        if (response.status === 429) {
          await new Promise(r => setTimeout(r, 3000 * (i + 1)));
          continue;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

export async function collectSteamData(gameTitle, genre, description, onProgress) {
  const dataPoints = [];
  const log = (msg) => {
    console.log(`[STEAM] ${msg}`);
    if (onProgress) onProgress({ source: 'Steam', message: msg, count: dataPoints.length });
  };

  log('Starting Steam data collection...');

  try {
    // 1. Search SteamSpy for genre data
    log(`Fetching ${genre} genre data from SteamSpy...`);
    const genreData = await fetchSteamSpyGenre(genre);
    
    for (const game of genreData) {
      dataPoints.push({
        type: 'steamspy_genre_game',
        source: 'SteamSpy',
        data: {
          appid: game.appid,
          name: game.name,
          developer: game.developer,
          publisher: game.publisher,
          positive: game.positive,
          negative: game.negative,
          owners: game.owners,
          average_playtime: game.average_forever,
          median_playtime: game.median_forever,
          ccu: game.ccu,
          price: game.price,
          tags: game.tags
        }
      });
    }
    log(`Found ${genreData.length} games in genre from SteamSpy`);

    // 2. Get top sellers in genre
    log('Fetching top selling games...');
    const topSellers = await fetchSteamSpyTop100();
    
    for (const game of topSellers.slice(0, 50)) {
      if (dataPoints.some(dp => dp.data?.appid === game.appid)) continue;
      
      dataPoints.push({
        type: 'top_seller',
        source: 'SteamSpy',
        data: {
          appid: game.appid,
          name: game.name,
          developer: game.developer,
          publisher: game.publisher,
          positive: game.positive,
          negative: game.negative,
          owners: game.owners,
          price: game.price,
          score_rank: game.score_rank
        }
      });
    }
    log(`Added ${Math.min(topSellers.length, 50)} top sellers`);

    // 3. Search for similar games by keywords
    log(`Searching for games similar to: ${gameTitle}`);
    const keywords = extractKeywords(gameTitle, description);
    
    for (const keyword of keywords.slice(0, 3)) {
      try {
        const searchResults = await searchSteamSpy(keyword);
        for (const game of searchResults.slice(0, 10)) {
          if (dataPoints.some(dp => dp.data?.appid === game.appid)) continue;
          
          dataPoints.push({
            type: 'keyword_search',
            source: 'SteamSpy',
            keyword: keyword,
            data: {
              appid: game.appid,
              name: game.name,
              developer: game.developer,
              positive: game.positive,
              negative: game.negative,
              owners: game.owners,
              price: game.price
            }
          });
        }
        await new Promise(r => setTimeout(r, 1000)); // Rate limit
      } catch (error) {
        log(`Keyword search failed for ${keyword}: ${error.message}`);
      }
    }

    // 4. Get detailed info for top games
    const topGames = dataPoints
      .filter(dp => dp.data?.positive)
      .sort((a, b) => (b.data.positive || 0) - (a.data.positive || 0))
      .slice(0, 20);

    log(`Fetching Steam store details for ${topGames.length} top games...`);
    
    for (const gameDP of topGames) {
      try {
        const details = await fetchSteamAppDetails(gameDP.data.appid);
        
        if (details) {
          dataPoints.push({
            type: 'steam_app_details',
            source: 'Steam Store',
            data: {
              appid: gameDP.data.appid,
              name: details.name,
              type: details.type,
              is_free: details.is_free,
              required_age: details.required_age,
              detailed_description: details.detailed_description?.substring(0, 1000),
              short_description: details.short_description,
              supported_languages: details.supported_languages,
              header_image: details.header_image,
              developers: details.developers,
              publishers: details.publishers,
              price_overview: details.price_overview,
              platforms: details.platforms,
              metacritic: details.metacritic,
              categories: details.categories?.map(c => c.description),
              genres: details.genres?.map(g => g.description),
              recommendations: details.recommendations?.total,
              achievements: details.achievements?.total,
              release_date: details.release_date,
              content_descriptors: details.content_descriptors?.notes
            }
          });

          // Get reviews summary
          const reviews = await fetchSteamReviews(gameDP.data.appid);
          if (reviews) {
            dataPoints.push({
              type: 'steam_reviews',
              source: 'Steam Reviews',
              data: {
                appid: gameDP.data.appid,
                name: gameDP.data.name,
                ...reviews
              }
            });
          }
        }
        
        await new Promise(r => setTimeout(r, 500)); // Rate limit
      } catch (error) {
        log(`Could not fetch details for ${gameDP.data.name}: ${error.message}`);
      }
    }

    // 5. Get recent releases in genre
    log('Fetching recent releases...');
    const recentReleases = await fetchSteamSpyRecent();
    
    for (const game of recentReleases.slice(0, 30)) {
      if (dataPoints.some(dp => dp.data?.appid === game.appid)) continue;
      
      dataPoints.push({
        type: 'recent_release',
        source: 'SteamSpy',
        data: {
          appid: game.appid,
          name: game.name,
          developer: game.developer,
          positive: game.positive,
          negative: game.negative,
          owners: game.owners,
          price: game.price,
          score_rank: game.score_rank
        }
      });
    }

    // 6. Analyze tag frequencies
    log('Analyzing tag frequencies...');
    const tagFrequencies = analyzeTagFrequencies(dataPoints);
    dataPoints.push({
      type: 'tag_analysis',
      source: 'Steam Analysis',
      data: {
        top_tags: tagFrequencies.slice(0, 30),
        total_unique_tags: tagFrequencies.length
      }
    });

    // 7. Calculate market statistics
    log('Calculating market statistics...');
    const marketStats = calculateMarketStats(dataPoints);
    dataPoints.push({
      type: 'market_statistics',
      source: 'Steam Analysis',
      data: marketStats
    });

    log(`Steam collection complete: ${dataPoints.length} data points`);

  } catch (error) {
    log(`Error during Steam collection: ${error.message}`);
  }

  return {
    source: 'Steam',
    dataPoints,
    count: dataPoints.length,
    timestamp: new Date().toISOString()
  };
}

async function fetchSteamSpyGenre(genre) {
  // Map genre to SteamSpy tag
  const tagMap = {
    'action': 'Action',
    'adventure': 'Adventure',
    'rpg': 'RPG',
    'strategy': 'Strategy',
    'simulation': 'Simulation',
    'puzzle': 'Puzzle',
    'platformer': 'Platformer',
    'shooter': 'Shooter',
    'racing': 'Racing',
    'sports': 'Sports',
    'fighting': 'Fighting',
    'horror': 'Horror',
    'survival': 'Survival',
    'roguelike': 'Roguelike',
    'roguelite': 'Roguelite',
    'idle': 'Idler',
    'casual': 'Casual',
    'indie': 'Indie'
  };

  const tag = tagMap[genre.toLowerCase()] || genre;
  const url = `${STEAM_SPY_API}?request=tag&tag=${encodeURIComponent(tag)}`;
  
  try {
    const data = await fetchWithRetry(url);
    if (typeof data === 'object' && !Array.isArray(data)) {
      return Object.values(data).slice(0, 100);
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchSteamSpyTop100() {
  const url = `${STEAM_SPY_API}?request=top100in2weeks`;
  try {
    const data = await fetchWithRetry(url);
    if (typeof data === 'object' && !Array.isArray(data)) {
      return Object.values(data);
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchSteamSpyRecent() {
  const url = `${STEAM_SPY_API}?request=all&page=0`;
  try {
    const data = await fetchWithRetry(url);
    if (typeof data === 'object' && !Array.isArray(data)) {
      return Object.values(data).slice(0, 100);
    }
    return [];
  } catch {
    return [];
  }
}

async function searchSteamSpy(keyword) {
  // SteamSpy doesn't have a search, so we'll get all and filter
  // This is expensive, so we'll use cached top100 instead
  const url = `${STEAM_SPY_API}?request=top100forever`;
  try {
    const data = await fetchWithRetry(url);
    if (typeof data === 'object' && !Array.isArray(data)) {
      const games = Object.values(data);
      return games.filter(g => 
        g.name?.toLowerCase().includes(keyword.toLowerCase())
      );
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchSteamAppDetails(appid) {
  const url = `${STEAM_STORE_API}/appdetails?appids=${appid}`;
  try {
    const data = await fetchWithRetry(url);
    if (data && data[appid] && data[appid].success) {
      return data[appid].data;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchSteamReviews(appid) {
  const url = `https://store.steampowered.com/appreviews/${appid}?json=1&num_per_page=0`;
  try {
    const data = await fetchWithRetry(url);
    if (data && data.success) {
      return {
        total_positive: data.query_summary?.total_positive,
        total_negative: data.query_summary?.total_negative,
        total_reviews: data.query_summary?.total_reviews,
        review_score: data.query_summary?.review_score,
        review_score_desc: data.query_summary?.review_score_desc
      };
    }
    return null;
  } catch {
    return null;
  }
}

function analyzeTagFrequencies(dataPoints) {
  const tagCounts = {};
  
  for (const dp of dataPoints) {
    const tags = dp.data?.tags || dp.data?.categories || dp.data?.genres || [];
    
    if (typeof tags === 'object' && !Array.isArray(tags)) {
      // SteamSpy format: { "Indie": 1234, "Action": 5678 }
      for (const [tag, count] of Object.entries(tags)) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    } else if (Array.isArray(tags)) {
      for (const tag of tags) {
        const tagName = typeof tag === 'string' ? tag : tag.description || tag.name;
        if (tagName) {
          tagCounts[tagName] = (tagCounts[tagName] || 0) + 1;
        }
      }
    }
  }
  
  return Object.entries(tagCounts)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);
}

function calculateMarketStats(dataPoints) {
  const games = dataPoints.filter(dp => 
    dp.data?.positive !== undefined || dp.data?.recommendations !== undefined
  );
  
  const prices = games.map(g => g.data?.price || g.data?.price_overview?.final || 0).filter(p => p > 0);
  const reviews = games.map(g => (g.data?.positive || 0) + (g.data?.negative || 0)).filter(r => r > 0);
  const positiveRatios = games.map(g => {
    const pos = g.data?.positive || 0;
    const neg = g.data?.negative || 0;
    return pos + neg > 0 ? pos / (pos + neg) : null;
  }).filter(r => r !== null);

  return {
    total_games_analyzed: games.length,
    price_statistics: {
      average: prices.length > 0 ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0,
      median: prices.length > 0 ? prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)] : 0,
      min: prices.length > 0 ? Math.min(...prices) : 0,
      max: prices.length > 0 ? Math.max(...prices) : 0
    },
    review_statistics: {
      average_reviews: reviews.length > 0 ? Math.round(reviews.reduce((a, b) => a + b, 0) / reviews.length) : 0,
      median_reviews: reviews.length > 0 ? reviews.sort((a, b) => a - b)[Math.floor(reviews.length / 2)] : 0,
      average_positive_ratio: positiveRatios.length > 0 
        ? Math.round(positiveRatios.reduce((a, b) => a + b, 0) / positiveRatios.length * 100) 
        : 0
    }
  };
}

function extractKeywords(title, description) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'game', 'player', 'players', 'play']);
  
  const text = `${title} ${description}`.toLowerCase();
  const words = text.split(/\W+/).filter(w => w.length > 3 && !stopWords.has(w));
  
  return [...new Set(words)].slice(0, 10);
}

export default { collectSteamData };
