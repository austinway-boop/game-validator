import express from 'express';
import { getAllGenres, getGreatConjunctionGenres, getAvoidGenres, analyzeGenre } from '../services/genreAnalyzer.js';

const router = express.Router();

// GET /api/genres - Get all genres with success rates
router.get('/', (req, res) => {
  try {
    const genres = getAllGenres();
    res.json({
      total: genres.length,
      genres,
      meta: {
        success_definition: '1000+ Steam reviews (~$150K+ revenue)',
        data_period: '2024-2025',
        last_updated: '2026-02-02'
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/genres/great-conjunction - Get genres in "great conjunction"
router.get('/great-conjunction', (req, res) => {
  try {
    const conjunctions = getGreatConjunctionGenres();
    res.json({
      description: 'Genres where player demand exceeds supply - best opportunities right now',
      window_status: 'OPEN',
      genres: conjunctions
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/genres/avoid - Get genres to avoid
router.get('/avoid', (req, res) => {
  try {
    const avoid = getAvoidGenres();
    res.json({
      warning: 'These genres have extremely low success rates. Consider alternatives.',
      genres: avoid
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/genres/:genreKey - Get detailed info about a specific genre
router.get('/:genreKey', (req, res) => {
  try {
    const { genreKey } = req.params;
    const analysis = analyzeGenre(genreKey);
    
    if (!analysis.valid) {
      return res.status(404).json(analysis);
    }
    
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
