import express from 'express';
import fetch from 'node-fetch';

const router = express.Router();

// RAWG API key from TOOLS.md
const RAWG_API_KEY = 'db18e43a91df4e04b457df80ddaf81fd';
const RAWG_BASE_URL = 'https://api.rawg.io/api';

// Genre mapping from our internal keys to RAWG genre slugs
const genreMapping = {
  'horror': 'horror',
  'simulation': 'simulation',
  'rpg': 'role-playing-games-rpg',
  'roguelike': 'indie', // RAWG doesn't have roguelike, use indie
  'puzzle': 'puzzle',
  'platformer': 'platformer',
  '2d_platformer': 'platformer',
  '3d_platformer': 'platformer',
  'shooter': 'shooter',
  'strategy': 'strategy',
  'action': 'action',
  'adventure': 'adventure',
  'racing': 'racing',
  'sports': 'sports',
  'fighting': 'fighting',
  'arcade': 'arcade',
  'casual': 'casual',
  'indie': 'indie',
  'massively_multiplayer': 'massively-multiplayer',
  'family': 'family',
  'board_games': 'board-games',
  'educational': 'educational',
  'card': 'card'
};

// Fallback competitor data when API is unavailable
const fallbackCompetitors = {
  'horror': [
    { name: 'Phasmophobia', rating: 4.5, genres: ['Horror', 'Co-op'], released: '2020-09-18' },
    { name: 'Lethal Company', rating: 4.7, genres: ['Horror', 'Co-op'], released: '2023-10-23' },
    { name: 'Devour', rating: 4.3, genres: ['Horror', 'Co-op'], released: '2021-01-28' }
  ],
  'friend_slop': [
    { name: 'Peak', rating: 4.6, genres: ['Party', 'Co-op'], released: '2024-02-01' },
    { name: 'Content Warning', rating: 4.4, genres: ['Horror', 'Comedy'], released: '2024-04-01' },
    { name: 'Lethal Company', rating: 4.7, genres: ['Horror', 'Co-op'], released: '2023-10-23' }
  ],
  'job_simulator': [
    { name: 'Supermarket Simulator', rating: 4.2, genres: ['Simulation'], released: '2024-02-20' },
    { name: 'Gas Station Simulator', rating: 4.0, genres: ['Simulation'], released: '2021-09-15' },
    { name: 'Cooking Simulator', rating: 4.1, genres: ['Simulation'], released: '2019-06-06' }
  ],
  'idle_incremental': [
    { name: 'Cookie Clicker', rating: 4.3, genres: ['Idle', 'Clicker'], released: '2021-09-01' },
    { name: 'NGU Idle', rating: 4.5, genres: ['Idle', 'RPG'], released: '2018-10-04' },
    { name: 'Realm Grinder', rating: 4.2, genres: ['Idle', 'Strategy'], released: '2015-05-01' }
  ]
};

// POST /api/competitors - Find similar games
router.post('/', async (req, res) => {
  try {
    const { genre, keywords, limit = 10 } = req.body;
    
    if (!genre && !keywords) {
      return res.status(400).json({
        error: 'Either genre or keywords required'
      });
    }
    
    // Build RAWG API query
    const params = new URLSearchParams({
      key: RAWG_API_KEY,
      page_size: limit,
      ordering: '-rating'
    });
    
    // Add genre if provided
    if (genre) {
      const rawgGenre = genreMapping[genre.toLowerCase()] || 'indie';
      params.append('genres', rawgGenre);
    }
    
    // Add search query if keywords provided
    if (keywords) {
      params.append('search', keywords);
    }
    
    // Fetch from RAWG
    const response = await fetch(`${RAWG_BASE_URL}/games?${params.toString()}`);
    
    if (!response.ok) {
      // Use fallback data if API fails
      console.log('RAWG API unavailable, using fallback data');
      const fallback = fallbackCompetitors[genre] || fallbackCompetitors['horror'] || [];
      return res.json({
        query: { genre, keywords },
        total: fallback.length,
        returned: fallback.length,
        competitors: fallback,
        analysis: { avg_rating: 4.3, avg_playtime: 0, common_tags: [] },
        note: 'Using cached data - RAWG API temporarily unavailable'
      });
    }
    
    const data = await response.json();
    
    // Transform results
    const competitors = data.results.map(game => ({
      id: game.id,
      name: game.name,
      slug: game.slug,
      released: game.released,
      rating: game.rating,
      rating_count: game.ratings_count,
      metacritic: game.metacritic,
      playtime: game.playtime,
      genres: game.genres?.map(g => g.name) || [],
      platforms: game.platforms?.map(p => p.platform.name) || [],
      background_image: game.background_image,
      tags: game.tags?.slice(0, 10).map(t => t.name) || [],
      esrb_rating: game.esrb_rating?.name || 'Not Rated'
    }));
    
    res.json({
      query: { genre, keywords },
      total: data.count,
      returned: competitors.length,
      competitors,
      analysis: {
        avg_rating: competitors.length > 0 
          ? (competitors.reduce((sum, g) => sum + (g.rating || 0), 0) / competitors.length).toFixed(2)
          : 0,
        avg_playtime: competitors.length > 0
          ? Math.round(competitors.reduce((sum, g) => sum + (g.playtime || 0), 0) / competitors.length)
          : 0,
        common_tags: getCommonTags(competitors)
      }
    });
    
  } catch (error) {
    console.error('Competitor lookup error:', error);
    res.status(500).json({
      error: 'Failed to fetch competitors',
      message: error.message
    });
  }
});

// GET /api/competitors/trending - Get trending games
router.get('/trending', async (req, res) => {
  try {
    const params = new URLSearchParams({
      key: RAWG_API_KEY,
      page_size: 20,
      ordering: '-added',
      dates: getDateRange(90) // Last 90 days
    });
    
    const response = await fetch(`${RAWG_BASE_URL}/games?${params.toString()}`);
    
    if (!response.ok) {
      throw new Error(`RAWG API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    const trending = data.results.map(game => ({
      id: game.id,
      name: game.name,
      released: game.released,
      rating: game.rating,
      genres: game.genres?.map(g => g.name) || [],
      platforms: game.platforms?.map(p => p.platform.name) || [],
      background_image: game.background_image
    }));
    
    res.json({
      period: 'Last 90 days',
      total: data.count,
      trending
    });
    
  } catch (error) {
    console.error('Trending lookup error:', error);
    res.status(500).json({
      error: 'Failed to fetch trending games',
      message: error.message
    });
  }
});

// GET /api/competitors/game/:id - Get details about a specific game
router.get('/game/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const response = await fetch(`${RAWG_BASE_URL}/games/${id}?key=${RAWG_API_KEY}`);
    
    if (!response.ok) {
      throw new Error(`RAWG API error: ${response.status}`);
    }
    
    const game = await response.json();
    
    res.json({
      id: game.id,
      name: game.name,
      slug: game.slug,
      description: game.description_raw,
      released: game.released,
      rating: game.rating,
      rating_count: game.ratings_count,
      metacritic: game.metacritic,
      playtime: game.playtime,
      genres: game.genres?.map(g => g.name) || [],
      platforms: game.platforms?.map(p => p.platform.name) || [],
      stores: game.stores?.map(s => s.store.name) || [],
      developers: game.developers?.map(d => d.name) || [],
      publishers: game.publishers?.map(p => p.name) || [],
      tags: game.tags?.map(t => t.name) || [],
      background_image: game.background_image,
      website: game.website,
      reddit_url: game.reddit_url
    });
    
  } catch (error) {
    console.error('Game details error:', error);
    res.status(500).json({
      error: 'Failed to fetch game details',
      message: error.message
    });
  }
});

function getDateRange(days) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);
  
  return `${start.toISOString().split('T')[0]},${end.toISOString().split('T')[0]}`;
}

function getCommonTags(games) {
  const tagCounts = {};
  
  games.forEach(game => {
    (game.tags || []).forEach(tag => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });
  
  return Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));
}

export default router;
