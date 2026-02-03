import express from 'express';
import { runResearch } from '../services/researchEngine.js';
import { generateReport } from '../services/reportGenerator.js';

const router = express.Router();

// Store active validations for progress tracking
const activeValidations = new Map();

// POST /api/validate - Run full validation with comprehensive research
router.post('/', async (req, res) => {
  console.log('Received validation request:', req.body?.title);
  
  try {
    const {
      title,
      genre,
      secondaryGenre,
      description,
      platform,
      features,
      teamSize,
      devTimeMonths,
      budget,
      pricePoint
    } = req.body || {};
    
    // Validate required fields
    if (!title || !genre) {
      console.log('Missing required fields');
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['title', 'genre'],
        received: { title: !!title, genre: !!genre }
      });
    }
    
    const validationId = `val_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    
    console.log(`Starting validation ${validationId} for: ${title} (${genre})`);
    console.log('This will take 20-30 minutes to gather comprehensive research data...');
    
    // Store progress tracker
    activeValidations.set(validationId, {
      status: 'running',
      startTime: Date.now(),
      progress: [],
      lastUpdate: null
    });
    
    // Progress callback
    const progressCallback = (update) => {
      const validation = activeValidations.get(validationId);
      if (validation) {
        validation.lastUpdate = update;
        validation.progress.push(update);
      }
    };
    
    const input = {
      title,
      genre,
      secondaryGenre,
      description: description || '',
      platform: platform || 'steam',
      features: features || [],
      teamSize: parseInt(teamSize) || 1,
      devTimeMonths: parseInt(devTimeMonths) || 12,
      budget: parseInt(budget) || 0,
      pricePoint: parseFloat(pricePoint) || 15
    };
    
    // Run comprehensive research
    console.log('Starting comprehensive research...');
    const researchData = await runResearch(input, progressCallback);
    
    console.log(`Research complete: ${researchData.dataCollection.totalDataPoints} data points collected`);
    
    // Generate report from research
    console.log('Generating report...');
    const report = generateReport(researchData, input);
    
    // Mark validation as complete
    const validation = activeValidations.get(validationId);
    if (validation) {
      validation.status = 'complete';
      validation.result = report;
    }
    
    // Clean up old validations (keep last 10)
    if (activeValidations.size > 10) {
      const oldest = [...activeValidations.entries()]
        .sort((a, b) => a[1].startTime - b[1].startTime)[0];
      if (oldest) activeValidations.delete(oldest[0]);
    }
    
    console.log(`Validation complete. Score: ${report.overallScore}/100`);
    console.log(`Data points used: ${report.researchMetrics.dataPointsCollected}`);
    
    res.json({
      validationId,
      ...report
    });
    
  } catch (error) {
    console.error('Validation error:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({
      error: 'Validation failed',
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// GET /api/validate/progress/:id - Check validation progress
router.get('/progress/:id', (req, res) => {
  const { id } = req.params;
  
  const validation = activeValidations.get(id);
  
  if (!validation) {
    return res.status(404).json({ error: 'Validation not found' });
  }
  
  const elapsed = Math.round((Date.now() - validation.startTime) / 1000);
  
  res.json({
    id,
    status: validation.status,
    elapsedSeconds: elapsed,
    lastUpdate: validation.lastUpdate,
    progressLog: validation.progress.slice(-20) // Last 20 updates
  });
});

// GET /api/validate/quick - Quick genre check (kept for backwards compatibility)
router.get('/quick', (req, res) => {
  const { genre } = req.query;
  
  if (!genre) {
    return res.status(400).json({ error: 'Genre parameter required' });
  }
  
  // Import here to avoid circular dependency
  import('../services/genreAnalyzer.js').then(({ analyzeGenre }) => {
    const result = analyzeGenre(genre);
    res.json(result);
  }).catch(error => {
    res.status(500).json({ error: error.message });
  });
});

// POST /api/validate/quick - Quick validation without full research (faster)
router.post('/quick', async (req, res) => {
  console.log('[QUICK] Request received');
  try {
    const { title, genre, description } = req.body;
    console.log('[QUICK] Validating:', title, genre);
    
    if (!title || !genre) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['title', 'genre']
      });
    }
    
    // Import the old validation engine for quick checks
    console.log('[QUICK] Importing validation engine...');
    const { runFullValidation } = await import('../services/validationEngine.js');
    
    console.log('[QUICK] Running validation...');
    const result = await runFullValidation({
      title,
      genre,
      description: description || '',
      platform: 'steam',
      features: [],
      teamSize: 1,
      devTimeMonths: 12,
      budget: 0,
      pricePoint: 15
    });
    
    console.log('[QUICK] Validation complete, score:', result.overallScore);
    result.note = 'This is a quick validation. For comprehensive research-backed analysis, use the full validation endpoint.';
    
    console.log('[QUICK] Sending response...');
    res.json(result);
    console.log('[QUICK] Response sent');
    
  } catch (error) {
    console.error('[QUICK] Error:', error.message);
    console.error('[QUICK] Stack:', error.stack);
    res.status(500).json({
      error: 'Quick validation failed',
      message: error.message
    });
  }
});

export default router;
