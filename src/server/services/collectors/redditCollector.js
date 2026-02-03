/**
 * Reddit Data Collector
 * Uses Reddit's public JSON API to gather:
 * - Game discussions
 * - Genre trends
 * - Community feedback
 * - Wishlist/hype posts
 * - Developer AMAs
 */

const REDDIT_BASE = 'https://www.reddit.com';

// Gaming-related subreddits to search
const GAMING_SUBREDDITS = [
  'gamedev',
  'indiegaming',
  'IndieGaming',
  'gaming',
  'Games',
  'pcgaming',
  'Steam',
  'SteamDeck',
  'patientgamers',
  'truegaming',
  'gamingsuggestions',
  'shouldibuythisgame',
  'roguelikes',
  'roguelites',
  'incremental_games',
  'survivalgames',
  'horrorgaming',
  'playmygame'
];

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'GameValidator/1.0 (Research Tool)'
        }
      });
      
      if (!response.ok) {
        if (response.status === 429) {
          const waitTime = 5000 * (i + 1);
          console.log(`[REDDIT] Rate limited, waiting ${waitTime}ms...`);
          await new Promise(r => setTimeout(r, waitTime));
          continue;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(r => setTimeout(r, 2000 * (i + 1)));
    }
  }
}

export async function collectRedditData(gameTitle, genre, description, onProgress) {
  const dataPoints = [];
  const log = (msg) => {
    console.log(`[REDDIT] ${msg}`);
    if (onProgress) onProgress({ source: 'Reddit', message: msg, count: dataPoints.length });
  };

  log('Starting Reddit data collection...');

  const keywords = extractKeywords(gameTitle, description, genre);
  
  try {
    // 1. Search r/gamedev for genre discussions
    log('Searching r/gamedev for genre insights...');
    const gamedevPosts = await searchSubreddit('gamedev', genre, 50);
    
    for (const post of gamedevPosts) {
      dataPoints.push({
        type: 'gamedev_discussion',
        source: 'Reddit/r/gamedev',
        data: {
          title: post.title,
          author: post.author,
          score: post.score,
          upvote_ratio: post.upvote_ratio,
          num_comments: post.num_comments,
          created_utc: post.created_utc,
          selftext: post.selftext?.substring(0, 500),
          url: `https://reddit.com${post.permalink}`,
          flair: post.link_flair_text
        }
      });
    }
    log(`Found ${gamedevPosts.length} r/gamedev posts`);
    
    await new Promise(r => setTimeout(r, 2000)); // Rate limit

    // 2. Search r/indiegaming for similar games
    log('Searching r/indiegaming for similar games...');
    const indieGamingPosts = await searchSubreddit('indiegaming', genre, 50);
    
    for (const post of indieGamingPosts) {
      dataPoints.push({
        type: 'indie_showcase',
        source: 'Reddit/r/indiegaming',
        data: {
          title: post.title,
          score: post.score,
          num_comments: post.num_comments,
          created_utc: post.created_utc,
          url: post.url,
          permalink: `https://reddit.com${post.permalink}`
        }
      });
    }
    log(`Found ${indieGamingPosts.length} r/indiegaming posts`);

    await new Promise(r => setTimeout(r, 2000));

    // 3. Search for game recommendations in genre
    log('Searching for game recommendations...');
    const recPosts = await searchSubreddit('gamingsuggestions', genre, 30);
    
    for (const post of recPosts) {
      dataPoints.push({
        type: 'recommendation_request',
        source: 'Reddit/r/gamingsuggestions',
        data: {
          title: post.title,
          score: post.score,
          num_comments: post.num_comments,
          created_utc: post.created_utc,
          selftext: post.selftext?.substring(0, 500),
          url: `https://reddit.com${post.permalink}`
        }
      });
    }

    await new Promise(r => setTimeout(r, 2000));

    // 4. Search r/Steam for discussions
    log('Searching r/Steam for discussions...');
    const steamPosts = await searchSubreddit('Steam', genre, 30);
    
    for (const post of steamPosts) {
      dataPoints.push({
        type: 'steam_discussion',
        source: 'Reddit/r/Steam',
        data: {
          title: post.title,
          score: post.score,
          num_comments: post.num_comments,
          created_utc: post.created_utc,
          permalink: `https://reddit.com${post.permalink}`
        }
      });
    }

    await new Promise(r => setTimeout(r, 2000));

    // 5. Search with title keywords
    log(`Searching with keywords: ${keywords.slice(0, 3).join(', ')}...`);
    for (const keyword of keywords.slice(0, 3)) {
      try {
        const keywordPosts = await searchRedditAll(keyword + ' game', 20);
        
        for (const post of keywordPosts) {
          dataPoints.push({
            type: 'keyword_mention',
            source: `Reddit/${post.subreddit_name_prefixed}`,
            keyword: keyword,
            data: {
              title: post.title,
              subreddit: post.subreddit,
              score: post.score,
              num_comments: post.num_comments,
              created_utc: post.created_utc,
              permalink: `https://reddit.com${post.permalink}`
            }
          });
        }
        
        await new Promise(r => setTimeout(r, 2000));
      } catch (error) {
        log(`Keyword search failed for ${keyword}`);
      }
    }

    // 6. Get top posts from genre-specific subreddits
    const genreSubreddits = getGenreSubreddits(genre);
    log(`Checking genre-specific subreddits: ${genreSubreddits.join(', ')}...`);
    
    for (const subreddit of genreSubreddits.slice(0, 3)) {
      try {
        const topPosts = await getSubredditTop(subreddit, 25);
        
        for (const post of topPosts) {
          dataPoints.push({
            type: 'genre_community_post',
            source: `Reddit/r/${subreddit}`,
            data: {
              title: post.title,
              score: post.score,
              num_comments: post.num_comments,
              created_utc: post.created_utc,
              selftext: post.selftext?.substring(0, 300),
              permalink: `https://reddit.com${post.permalink}`
            }
          });
        }
        
        await new Promise(r => setTimeout(r, 2000));
      } catch (error) {
        log(`Could not fetch r/${subreddit}`);
      }
    }

    // 7. Search for "should I buy" discussions about similar games
    log('Searching for buyer intent discussions...');
    const buyerPosts = await searchSubreddit('shouldibuythisgame', genre, 20);
    
    for (const post of buyerPosts) {
      dataPoints.push({
        type: 'buyer_intent',
        source: 'Reddit/r/shouldibuythisgame',
        data: {
          title: post.title,
          score: post.score,
          num_comments: post.num_comments,
          created_utc: post.created_utc,
          selftext: post.selftext?.substring(0, 500)
        }
      });
    }

    // 8. Get hot posts from r/gaming and r/Games for trend context
    log('Fetching current gaming trends...');
    try {
      const hotGaming = await getSubredditHot('gaming', 30);
      for (const post of hotGaming) {
        dataPoints.push({
          type: 'current_trend',
          source: 'Reddit/r/gaming',
          data: {
            title: post.title,
            score: post.score,
            num_comments: post.num_comments,
            created_utc: post.created_utc
          }
        });
      }
    } catch (error) {
      log('Could not fetch r/gaming trends');
    }

    await new Promise(r => setTimeout(r, 2000));

    try {
      const hotGames = await getSubredditHot('Games', 30);
      for (const post of hotGames) {
        dataPoints.push({
          type: 'current_trend',
          source: 'Reddit/r/Games',
          data: {
            title: post.title,
            score: post.score,
            num_comments: post.num_comments,
            created_utc: post.created_utc
          }
        });
      }
    } catch (error) {
      log('Could not fetch r/Games trends');
    }

    // 9. Analyze sentiment and common topics
    log('Analyzing Reddit sentiment and topics...');
    const analysis = analyzeRedditData(dataPoints);
    dataPoints.push({
      type: 'reddit_analysis',
      source: 'Reddit Analysis',
      data: analysis
    });

    log(`Reddit collection complete: ${dataPoints.length} data points`);

  } catch (error) {
    log(`Error during Reddit collection: ${error.message}`);
  }

  return {
    source: 'Reddit',
    dataPoints,
    count: dataPoints.length,
    timestamp: new Date().toISOString()
  };
}

async function searchSubreddit(subreddit, query, limit = 25) {
  const url = `${REDDIT_BASE}/r/${subreddit}/search.json?q=${encodeURIComponent(query)}&restrict_sr=on&sort=relevance&t=year&limit=${limit}`;
  try {
    const data = await fetchWithRetry(url);
    return data.data?.children?.map(c => c.data) || [];
  } catch {
    return [];
  }
}

async function searchRedditAll(query, limit = 25) {
  const url = `${REDDIT_BASE}/search.json?q=${encodeURIComponent(query)}&sort=relevance&t=year&limit=${limit}`;
  try {
    const data = await fetchWithRetry(url);
    return data.data?.children?.map(c => c.data) || [];
  } catch {
    return [];
  }
}

async function getSubredditTop(subreddit, limit = 25) {
  const url = `${REDDIT_BASE}/r/${subreddit}/top.json?t=month&limit=${limit}`;
  try {
    const data = await fetchWithRetry(url);
    return data.data?.children?.map(c => c.data) || [];
  } catch {
    return [];
  }
}

async function getSubredditHot(subreddit, limit = 25) {
  const url = `${REDDIT_BASE}/r/${subreddit}/hot.json?limit=${limit}`;
  try {
    const data = await fetchWithRetry(url);
    return data.data?.children?.map(c => c.data) || [];
  } catch {
    return [];
  }
}

function getGenreSubreddits(genre) {
  const genreMap = {
    'horror': ['horrorgaming', 'HorrorGames', 'creepygaming'],
    'roguelike': ['roguelikes', 'roguelites'],
    'roguelite': ['roguelites', 'roguelikes'],
    'survival': ['survivalgames', 'SurvivalGaming'],
    'idle': ['incremental_games', 'idlegames'],
    'incremental': ['incremental_games', 'idlegames'],
    'rpg': ['rpg_gamers', 'JRPG', 'rpg'],
    'strategy': ['StrategyGames', '4Xgaming', 'RealTimeStrategy'],
    'simulation': ['SimulationGaming', 'tycoon'],
    'platformer': ['PlatformGames', 'metroidvania'],
    'action': ['ActionGames'],
    'adventure': ['AdventureGames', 'pointandclick'],
    'puzzle': ['puzzlegames'],
    'shooter': ['FPSGames', 'shootergames'],
    'multiplayer': ['MultiplayerGames', 'CoOpGaming'],
    'coop': ['CoOpGaming', 'localmultiplayer'],
    'indie': ['indiegaming', 'IndieGaming', 'playmygame']
  };

  const genreLower = genre.toLowerCase();
  return genreMap[genreLower] || ['indiegaming', 'gaming'];
}

function analyzeRedditData(dataPoints) {
  const posts = dataPoints.filter(dp => dp.data?.score !== undefined);
  
  // Calculate engagement metrics
  const scores = posts.map(p => p.data.score || 0);
  const comments = posts.map(p => p.data.num_comments || 0);
  
  // Extract common words from titles
  const titleWords = {};
  for (const post of posts) {
    const words = (post.data.title || '').toLowerCase().split(/\W+/);
    for (const word of words) {
      if (word.length > 4) {
        titleWords[word] = (titleWords[word] || 0) + 1;
      }
    }
  }
  
  const topWords = Object.entries(titleWords)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word, count]) => ({ word, count }));

  // Subreddit distribution
  const subredditCounts = {};
  for (const dp of dataPoints) {
    const sub = dp.source?.split('/')[1] || 'unknown';
    subredditCounts[sub] = (subredditCounts[sub] || 0) + 1;
  }

  return {
    total_posts_analyzed: posts.length,
    engagement: {
      average_score: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      max_score: scores.length > 0 ? Math.max(...scores) : 0,
      average_comments: comments.length > 0 ? Math.round(comments.reduce((a, b) => a + b, 0) / comments.length) : 0,
      max_comments: comments.length > 0 ? Math.max(...comments) : 0
    },
    common_topics: topWords,
    subreddit_distribution: subredditCounts,
    collection_timestamp: new Date().toISOString()
  };
}

function extractKeywords(title, description, genre) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'game', 'player', 'players', 'play', 'playing']);
  
  const text = `${title} ${description} ${genre}`.toLowerCase();
  const words = text.split(/\W+/).filter(w => w.length > 3 && !stopWords.has(w));
  
  return [...new Set(words)].slice(0, 10);
}

export default { collectRedditData };
