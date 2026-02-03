/**
 * RAWG.io Game Database Collector
 * Gathers: game metadata, ratings, reviews, similar games, tags, screenshots
 * API Key: db18e43a91df4e04b457df80ddaf81fd
 */

const RAWG_API_KEY = 'db18e43a91df4e04b457df80ddaf81fd';
const BASE_URL = 'https://api.rawg.io/api';

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        if (response.status === 429) {
          // Rate limited, wait and retry
          await new Promise(r => setTimeout(r, 2000 * (i + 1)));
          continue;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

export async function collectRAWGData(gameTitle, genre, description, onProgress) {
  const dataPoints = [];
  const log = (msg) => {
    console.log(`[RAWG] ${msg}`);
    if (onProgress) onProgress({ source: 'RAWG', message: msg, count: dataPoints.length });
  };

  log('Starting RAWG data collection...');

  // Extract keywords from title and description
  const keywords = extractKeywords(gameTitle, description);
  
  try {
    // 1. Search for similar games by title/keywords
    log(`Searching for games matching: ${gameTitle}`);
    const searchResults = await searchGames(gameTitle, 20);
    
    for (const game of searchResults) {
      dataPoints.push({
        type: 'similar_game',
        source: 'RAWG',
        data: {
          id: game.id,
          name: game.name,
          rating: game.rating,
          ratings_count: game.ratings_count,
          metacritic: game.metacritic,
          released: game.released,
          genres: game.genres?.map(g => g.name) || [],
          tags: game.tags?.slice(0, 10).map(t => t.name) || [],
          platforms: game.platforms?.map(p => p.platform.name) || [],
          playtime: game.playtime,
          suggestions_count: game.suggestions_count
        }
      });
    }
    log(`Found ${searchResults.length} similar games`);

    // 2. Search by genre
    log(`Searching for ${genre} games...`);
    const genreGames = await searchByGenre(genre, 40);
    
    for (const game of genreGames) {
      // Skip duplicates
      if (dataPoints.some(dp => dp.data?.id === game.id)) continue;
      
      dataPoints.push({
        type: 'genre_game',
        source: 'RAWG',
        data: {
          id: game.id,
          name: game.name,
          rating: game.rating,
          ratings_count: game.ratings_count,
          metacritic: game.metacritic,
          released: game.released,
          genres: game.genres?.map(g => g.name) || [],
          tags: game.tags?.slice(0, 10).map(t => t.name) || [],
          esrb_rating: game.esrb_rating?.name
        }
      });
    }
    log(`Found ${genreGames.length} games in genre`);

    // 3. Get detailed info for top 15 most relevant games
    const topGames = dataPoints
      .filter(dp => dp.type === 'similar_game' || dp.type === 'genre_game')
      .sort((a, b) => (b.data?.ratings_count || 0) - (a.data?.ratings_count || 0))
      .slice(0, 15);

    log(`Fetching detailed data for ${topGames.length} top games...`);
    
    for (const gameDP of topGames) {
      try {
        const details = await getGameDetails(gameDP.data.id);
        
        dataPoints.push({
          type: 'game_details',
          source: 'RAWG',
          data: {
            id: details.id,
            name: details.name,
            description_raw: details.description_raw?.substring(0, 500),
            rating: details.rating,
            ratings_count: details.ratings_count,
            ratings_distribution: details.ratings,
            metacritic: details.metacritic,
            metacritic_platforms: details.metacritic_platforms,
            released: details.released,
            updated: details.updated,
            playtime: details.playtime,
            achievements_count: details.achievements_count,
            creators_count: details.creators_count,
            publishers: details.publishers?.map(p => p.name) || [],
            developers: details.developers?.map(d => d.name) || [],
            genres: details.genres?.map(g => g.name) || [],
            tags: details.tags?.slice(0, 20).map(t => ({ name: t.name, games_count: t.games_count })) || [],
            stores: details.stores?.map(s => s.store.name) || [],
            clip: details.clip?.clip,
            esrb_rating: details.esrb_rating?.name
          }
        });

        // Get screenshots
        const screenshots = await getGameScreenshots(gameDP.data.id);
        if (screenshots.length > 0) {
          dataPoints.push({
            type: 'game_screenshots',
            source: 'RAWG',
            data: {
              game_id: gameDP.data.id,
              game_name: gameDP.data.name,
              screenshots: screenshots.slice(0, 5).map(s => s.image)
            }
          });
        }

        // Get game series if exists
        const series = await getGameSeries(gameDP.data.id);
        if (series.length > 0) {
          dataPoints.push({
            type: 'game_series',
            source: 'RAWG',
            data: {
              game_id: gameDP.data.id,
              game_name: gameDP.data.name,
              series_games: series.map(g => ({
                name: g.name,
                rating: g.rating,
                released: g.released
              }))
            }
          });
        }

        // Small delay to avoid rate limits
        await new Promise(r => setTimeout(r, 200));
        
      } catch (error) {
        log(`Warning: Could not get details for ${gameDP.data.name}: ${error.message}`);
      }
    }

    // 4. Get genre statistics
    log('Fetching genre statistics...');
    const genreStats = await getGenreStats();
    for (const genreStat of genreStats) {
      dataPoints.push({
        type: 'genre_stats',
        source: 'RAWG',
        data: genreStat
      });
    }

    // 5. Get platform statistics
    log('Fetching platform statistics...');
    const platformStats = await getPlatformStats();
    for (const platform of platformStats) {
      dataPoints.push({
        type: 'platform_stats',
        source: 'RAWG',
        data: platform
      });
    }

    // 6. Get tag data for relevant tags
    log('Fetching tag popularity data...');
    const relevantTags = extractRelevantTags(dataPoints);
    for (const tag of relevantTags.slice(0, 20)) {
      try {
        const tagData = await getTagDetails(tag);
        if (tagData) {
          dataPoints.push({
            type: 'tag_details',
            source: 'RAWG',
            data: tagData
          });
        }
      } catch (error) {
        // Tag not found, skip
      }
    }

    // 7. Search for keyword variations
    log('Searching keyword variations...');
    for (const keyword of keywords.slice(0, 5)) {
      const keywordResults = await searchGames(keyword, 10);
      for (const game of keywordResults) {
        if (dataPoints.some(dp => dp.data?.id === game.id)) continue;
        
        dataPoints.push({
          type: 'keyword_match',
          source: 'RAWG',
          keyword: keyword,
          data: {
            id: game.id,
            name: game.name,
            rating: game.rating,
            ratings_count: game.ratings_count,
            released: game.released
          }
        });
      }
    }

    log(`RAWG collection complete: ${dataPoints.length} data points`);
    
  } catch (error) {
    log(`Error during RAWG collection: ${error.message}`);
  }

  return {
    source: 'RAWG',
    dataPoints,
    count: dataPoints.length,
    timestamp: new Date().toISOString()
  };
}

async function searchGames(query, pageSize = 20) {
  const url = `${BASE_URL}/games?key=${RAWG_API_KEY}&search=${encodeURIComponent(query)}&page_size=${pageSize}&ordering=-rating`;
  const data = await fetchWithRetry(url);
  return data.results || [];
}

async function searchByGenre(genre, pageSize = 40) {
  // Map common genre names to RAWG genre slugs
  const genreMap = {
    'action': 'action',
    'adventure': 'adventure',
    'rpg': 'role-playing-games-rpg',
    'strategy': 'strategy',
    'simulation': 'simulation',
    'puzzle': 'puzzle',
    'platformer': 'platformer',
    'shooter': 'shooter',
    'racing': 'racing',
    'sports': 'sports',
    'fighting': 'fighting',
    'horror': 'action', // Search horror as tag instead
    'survival': 'action',
    'roguelike': 'indie',
    'idle': 'casual',
    'casual': 'casual',
    'indie': 'indie'
  };

  const genreSlug = genreMap[genre.toLowerCase()] || genre.toLowerCase();
  const url = `${BASE_URL}/games?key=${RAWG_API_KEY}&genres=${genreSlug}&page_size=${pageSize}&ordering=-added`;
  const data = await fetchWithRetry(url);
  return data.results || [];
}

async function getGameDetails(gameId) {
  const url = `${BASE_URL}/games/${gameId}?key=${RAWG_API_KEY}`;
  return await fetchWithRetry(url);
}

async function getGameScreenshots(gameId) {
  const url = `${BASE_URL}/games/${gameId}/screenshots?key=${RAWG_API_KEY}`;
  const data = await fetchWithRetry(url);
  return data.results || [];
}

async function getGameSeries(gameId) {
  const url = `${BASE_URL}/games/${gameId}/game-series?key=${RAWG_API_KEY}`;
  const data = await fetchWithRetry(url);
  return data.results || [];
}

async function getGenreStats() {
  const url = `${BASE_URL}/genres?key=${RAWG_API_KEY}`;
  const data = await fetchWithRetry(url);
  return (data.results || []).map(g => ({
    id: g.id,
    name: g.name,
    slug: g.slug,
    games_count: g.games_count,
    image_background: g.image_background
  }));
}

async function getPlatformStats() {
  const url = `${BASE_URL}/platforms?key=${RAWG_API_KEY}&page_size=20`;
  const data = await fetchWithRetry(url);
  return (data.results || []).map(p => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    games_count: p.games_count,
    year_start: p.year_start,
    year_end: p.year_end
  }));
}

async function getTagDetails(tagSlug) {
  const url = `${BASE_URL}/tags/${tagSlug}?key=${RAWG_API_KEY}`;
  try {
    const data = await fetchWithRetry(url);
    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      games_count: data.games_count,
      description: data.description?.substring(0, 300)
    };
  } catch {
    return null;
  }
}

function extractKeywords(title, description) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'dare', 'ought', 'used', 'game', 'player', 'players', 'play', 'playing']);
  
  const text = `${title} ${description}`.toLowerCase();
  const words = text.split(/\W+/).filter(w => w.length > 3 && !stopWords.has(w));
  
  // Get unique keywords
  return [...new Set(words)].slice(0, 10);
}

function extractRelevantTags(dataPoints) {
  const tagCounts = {};
  
  for (const dp of dataPoints) {
    const tags = dp.data?.tags || [];
    for (const tag of tags) {
      const tagName = typeof tag === 'string' ? tag : tag.name;
      if (tagName) {
        tagCounts[tagName.toLowerCase().replace(/\s+/g, '-')] = (tagCounts[tagName] || 0) + 1;
      }
    }
  }
  
  return Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);
}

export default { collectRAWGData };
