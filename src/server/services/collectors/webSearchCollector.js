/**
 * Web Search Data Collector
 * Uses web fetching to gather:
 * - News articles about the genre
 * - Blog posts and reviews
 * - Industry analysis
 * - Developer postmortems
 * - Market reports
 */

// We'll use multiple search approaches since we don't have a direct search API
const NEWS_SITES = [
  'gamedeveloper.com',
  'kotaku.com', 
  'polygon.com',
  'ign.com',
  'gamerant.com',
  'pcgamer.com',
  'rockpapershotgun.com',
  'eurogamer.net'
];

const INDIE_SITES = [
  'itch.io',
  'indiedb.com'
];

export async function collectWebData(gameTitle, genre, description, onProgress) {
  const dataPoints = [];
  const log = (msg) => {
    console.log(`[WEB] ${msg}`);
    if (onProgress) onProgress({ source: 'Web Search', message: msg, count: dataPoints.length });
  };

  log('Starting web data collection...');
  
  const keywords = extractKeywords(gameTitle, description, genre);

  try {
    // 1. Fetch itch.io data for the genre
    log(`Fetching itch.io ${genre} games...`);
    const itchData = await fetchItchioData(genre);
    
    for (const game of itchData) {
      dataPoints.push({
        type: 'itch_game',
        source: 'itch.io',
        data: game
      });
    }
    log(`Found ${itchData.length} itch.io games`);

    await new Promise(r => setTimeout(r, 1000));

    // 2. Fetch IndieDB data
    log(`Fetching IndieDB ${genre} games...`);
    const indiedbData = await fetchIndieDBData(genre);
    
    for (const game of indiedbData) {
      dataPoints.push({
        type: 'indiedb_game',
        source: 'IndieDB',
        data: game
      });
    }
    log(`Found ${indiedbData.length} IndieDB games`);

    await new Promise(r => setTimeout(r, 1000));

    // 3. Fetch game news/articles
    log('Fetching gaming news and articles...');
    
    for (const keyword of keywords.slice(0, 3)) {
      try {
        const articles = await searchGameNews(keyword, genre);
        for (const article of articles) {
          dataPoints.push({
            type: 'news_article',
            source: article.source,
            keyword: keyword,
            data: article
          });
        }
        await new Promise(r => setTimeout(r, 500));
      } catch (error) {
        log(`News search failed for ${keyword}`);
      }
    }

    // 4. Fetch postmortems and dev insights
    log('Searching for developer postmortems...');
    const postmortems = await fetchPostmortems(genre);
    
    for (const pm of postmortems) {
      dataPoints.push({
        type: 'postmortem',
        source: 'Gamasutra/GameDeveloper',
        data: pm
      });
    }
    log(`Found ${postmortems.length} postmortems/articles`);

    // 5. Gather Wikipedia/general info about the genre
    log('Fetching genre background information...');
    const genreInfo = await fetchGenreInfo(genre);
    
    if (genreInfo) {
      dataPoints.push({
        type: 'genre_info',
        source: 'Wikipedia',
        data: genreInfo
      });
    }

    // 6. Get GDC/conference talk data
    log('Searching for GDC talks and presentations...');
    const gdcTalks = await fetchGDCTalks(genre);
    
    for (const talk of gdcTalks) {
      dataPoints.push({
        type: 'gdc_talk',
        source: 'GDC Vault',
        data: talk
      });
    }

    // 7. Market analysis articles
    log('Searching for market analysis...');
    const marketAnalysis = await fetchMarketAnalysis(genre);
    
    for (const analysis of marketAnalysis) {
      dataPoints.push({
        type: 'market_analysis',
        source: analysis.source,
        data: analysis
      });
    }

    // 8. Compile summary
    log('Compiling web data summary...');
    const summary = compileWebSummary(dataPoints);
    dataPoints.push({
      type: 'web_summary',
      source: 'Web Analysis',
      data: summary
    });

    log(`Web collection complete: ${dataPoints.length} data points`);

  } catch (error) {
    log(`Error during web collection: ${error.message}`);
  }

  return {
    source: 'Web',
    dataPoints,
    count: dataPoints.length,
    timestamp: new Date().toISOString()
  };
}

async function fetchItchioData(genre) {
  // itch.io has a public browse API
  const genreMap = {
    'action': 'action',
    'adventure': 'adventure',
    'rpg': 'role-playing',
    'strategy': 'strategy',
    'simulation': 'simulation',
    'puzzle': 'puzzle',
    'platformer': 'platformer',
    'shooter': 'shooter',
    'horror': 'horror',
    'survival': 'survival',
    'roguelike': 'roguelike',
    'idle': 'idle',
    'visual-novel': 'visual-novel'
  };

  const itchGenre = genreMap[genre.toLowerCase()] || genre.toLowerCase();
  
  try {
    // Fetch top games in genre with timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    
    const response = await fetch(`https://itch.io/games/top-rated/genre-${itchGenre}`, {
      headers: { 'User-Agent': 'GameValidator/1.0' },
      signal: controller.signal
    });
    
    clearTimeout(timeout);
    
    if (!response.ok) return [];
    
    const html = await response.text();
    
    // Parse game data from HTML
    const games = parseItchioGames(html);
    return games.slice(0, 50);
  } catch (error) {
    console.log(`[WEB] itch.io fetch failed: ${error.message}`);
    return [];
  }
}

function parseItchioGames(html) {
  const games = [];
  
  // Simple regex parsing for game cards
  const gameCardRegex = /class="game_cell[^"]*"[^>]*>[\s\S]*?<a[^>]*class="title[^"]*"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  
  let match;
  while ((match = gameCardRegex.exec(html)) !== null && games.length < 50) {
    games.push({
      url: match[1],
      title: match[2].trim(),
      platform: 'itch.io'
    });
  }
  
  // Also try to extract from JSON-LD if available
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (jsonLdMatch) {
    try {
      const jsonData = JSON.parse(jsonLdMatch[1]);
      if (Array.isArray(jsonData)) {
        for (const item of jsonData) {
          if (item['@type'] === 'VideoGame' || item['@type'] === 'SoftwareApplication') {
            games.push({
              name: item.name,
              url: item.url,
              description: item.description?.substring(0, 200),
              author: item.author?.name,
              rating: item.aggregateRating?.ratingValue
            });
          }
        }
      }
    } catch {}
  }
  
  return games;
}

async function fetchIndieDBData(genre) {
  try {
    const response = await fetch(`https://www.indiedb.com/games?filter=t&sort=visitstotal-desc&style=def&theme=${encodeURIComponent(genre)}`, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    if (!response.ok) return [];
    
    const html = await response.text();
    
    // Parse game listings
    const games = parseIndieDBGames(html);
    return games.slice(0, 30);
  } catch {
    return [];
  }
}

function parseIndieDBGames(html) {
  const games = [];
  
  // Parse game listings from HTML
  const gameRegex = /<div class="row.*?">[\s\S]*?<a href="(\/games\/[^"]+)"[^>]*>[\s\S]*?<h4>([^<]+)<\/h4>/g;
  
  let match;
  while ((match = gameRegex.exec(html)) !== null && games.length < 30) {
    games.push({
      url: `https://www.indiedb.com${match[1]}`,
      title: match[2].trim(),
      platform: 'IndieDB'
    });
  }
  
  return games;
}

async function searchGameNews(keyword, genre) {
  const articles = [];
  
  // Search Google News-style aggregation
  try {
    const query = encodeURIComponent(`${keyword} ${genre} game indie`);
    
    // Try to get articles from game developer
    const gdResponse = await fetch(`https://www.gamedeveloper.com/search?query=${query}`, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    if (gdResponse.ok) {
      const html = await gdResponse.text();
      const parsed = parseNewsArticles(html, 'GameDeveloper');
      articles.push(...parsed);
    }
  } catch {}

  return articles.slice(0, 10);
}

function parseNewsArticles(html, source) {
  const articles = [];
  
  // Generic article parsing
  const articleRegex = /<article[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>[\s\S]*?<h[23][^>]*>([^<]+)<\/h[23]>/g;
  
  let match;
  while ((match = articleRegex.exec(html)) !== null && articles.length < 10) {
    articles.push({
      url: match[1].startsWith('http') ? match[1] : `https://${source.toLowerCase().replace(/\s/g, '')}.com${match[1]}`,
      title: match[2].trim(),
      source: source
    });
  }
  
  return articles;
}

async function fetchPostmortems(genre) {
  const postmortems = [];
  
  try {
    // Search gamedeveloper.com for postmortems
    const response = await fetch(`https://www.gamedeveloper.com/search?query=${encodeURIComponent(genre + ' postmortem')}`, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    if (response.ok) {
      const html = await response.text();
      const articles = parseNewsArticles(html, 'GameDeveloper');
      postmortems.push(...articles);
    }
  } catch {}

  return postmortems.slice(0, 15);
}

async function fetchGenreInfo(genre) {
  try {
    // Fetch Wikipedia article about the genre
    const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(genre.replace(/\s+/g, '_'))}_video_game`;
    
    const response = await fetch(wikiUrl, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    if (response.ok) {
      const data = await response.json();
      return {
        title: data.title,
        extract: data.extract,
        url: data.content_urls?.desktop?.page
      };
    }
  } catch {}

  // Try alternative search
  try {
    const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(genre.replace(/\s+/g, '_'))}`;
    
    const response = await fetch(wikiUrl, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    if (response.ok) {
      const data = await response.json();
      return {
        title: data.title,
        extract: data.extract,
        url: data.content_urls?.desktop?.page
      };
    }
  } catch {}

  return null;
}

async function fetchGDCTalks(genre) {
  const talks = [];
  
  try {
    // GDC Vault has a search, but requires login for full content
    // We can still get public listings
    const response = await fetch(`https://gdcvault.com/search.php#&q=${encodeURIComponent(genre)}&qf%5B%5D=speakers&qf%5B%5D=title&qf%5B%5D=description&sort=relevance&conference=`, {
      headers: { 'User-Agent': 'GameValidator/1.0' }
    });
    
    // For now, return placeholder - actual parsing would require more complex handling
    talks.push({
      note: `GDC talks about ${genre} available at gdcvault.com`,
      search_url: `https://gdcvault.com/search.php#&q=${encodeURIComponent(genre)}`
    });
  } catch {}

  return talks;
}

async function fetchMarketAnalysis(genre) {
  const analyses = [];
  
  // Add known market analysis sources
  analyses.push({
    source: 'Steam250',
    url: 'https://steam250.com/',
    note: 'Steam game rankings and trends'
  });
  
  analyses.push({
    source: 'SteamDB',
    url: `https://steamdb.info/charts/`,
    note: 'Steam database and sales charts'
  });
  
  analyses.push({
    source: 'Game Discovery Co',
    url: 'https://newsletter.gamediscover.co/',
    note: 'Indie game market analysis newsletter'
  });
  
  analyses.push({
    source: 'Video Game Insights',
    url: 'https://vginsights.com/',
    note: 'Steam sales estimates and market data'
  });
  
  analyses.push({
    source: 'HowLongToBeat',
    url: `https://howlongtobeat.com/stats?q=${encodeURIComponent(genre)}`,
    note: 'Game completion time statistics'
  });

  return analyses;
}

function compileWebSummary(dataPoints) {
  const sources = {};
  
  for (const dp of dataPoints) {
    const source = dp.source || 'unknown';
    sources[source] = (sources[source] || 0) + 1;
  }
  
  return {
    total_data_points: dataPoints.length,
    sources_breakdown: sources,
    itch_games_found: dataPoints.filter(dp => dp.type === 'itch_game').length,
    indiedb_games_found: dataPoints.filter(dp => dp.type === 'indiedb_game').length,
    articles_found: dataPoints.filter(dp => dp.type === 'news_article' || dp.type === 'postmortem').length,
    collection_timestamp: new Date().toISOString()
  };
}

function extractKeywords(title, description, genre) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'game', 'player', 'players', 'play']);
  
  const text = `${title} ${description} ${genre}`.toLowerCase();
  const words = text.split(/\W+/).filter(w => w.length > 3 && !stopWords.has(w));
  
  return [...new Set(words)].slice(0, 10);
}

export default { collectWebData };
