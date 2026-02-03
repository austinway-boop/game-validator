import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import validateRouter from './routes/validate.js';
import genresRouter from './routes/genres.js';
import competitorsRouter from './routes/competitors.js';
import { runResearch } from './services/researchEngine.js';
import { generateReport } from './services/reportGenerator.js';
import { analyzeWithClaude } from './services/aiAnalyzer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from client build
app.use(express.static(path.join(__dirname, '../client/dist')));

// API Routes
app.use('/api/validate', validateRouter);
app.use('/api/genres', genresRouter);
app.use('/api/competitors', competitorsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    version: '2.0.0',
    name: 'Game Market Analyzer'
  });
});

// Deep Research endpoint - COMPREHENSIVE VERSION
// Uses all 5 collectors: Steam, Reddit, YouTube, Web, RAWG
// Expected time: 15-30 minutes for ~2500 data points
app.post('/api/research', async (req, res) => {
  const { gameTitle, genre, description } = req.body;
  
  if (!gameTitle || !genre) {
    return res.status(400).json({ 
      error: 'Missing required fields', 
      required: ['gameTitle', 'genre'] 
    });
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[RESEARCH] STARTING COMPREHENSIVE RESEARCH`);
  console.log(`[RESEARCH] Game: "${gameTitle}" | Genre: ${genre}`);
  console.log(`[RESEARCH] Expected time: 15-30 minutes`);
  console.log(`[RESEARCH] Target: ~2500 data points from 5 sources`);
  console.log(`${'='.repeat(60)}\n`);
  
  try {
    const input = {
      title: gameTitle,
      genre,
      description: description || ''
    };
    
    // Run comprehensive research with all collectors
    const researchData = await runResearch(input, (progress) => {
      if (progress.type === 'progress') {
        console.log(`[RESEARCH] ${progress.source}: ${progress.message} (${progress.totalCount}/${progress.target} total)`);
      } else {
        console.log(`[RESEARCH] ${progress.message}`);
      }
    });
    
    console.log(`\n[RESEARCH] Data collection complete!`);
    console.log(`[RESEARCH] Total: ${researchData.dataCollection.totalDataPoints} data points`);
    console.log(`[RESEARCH] Duration: ${researchData.duration.formatted}`);
    
    // Generate rule-based report first
    console.log(`[RESEARCH] Generating initial report...`);
    const report = generateReport(researchData, input);
    
    // Now run AI analysis with Claude
    console.log(`[RESEARCH] Running Claude AI analysis...`);
    let aiAnalysis = null;
    try {
      aiAnalysis = await analyzeWithClaude(
        gameTitle,
        genre,
        description || '',
        researchData.summary
      );
      console.log(`[RESEARCH] AI analysis complete! Score: ${aiAnalysis.overallScore}/100`);
    } catch (aiError) {
      console.error(`[RESEARCH] AI analysis failed:`, aiError.message);
    }
    
    // Format response to match frontend expectations
    const response = {
      metadata: {
        gameTitle,
        genre,
        description: description || '',
        totalDataPoints: researchData.dataCollection.totalDataPoints,
        durationSeconds: researchData.duration.seconds,
        durationFormatted: researchData.duration.formatted,
        timestamp: researchData.timestamp,
        collectors: researchData.dataCollection.breakdown
      },
      rawData: {
        steamGames: researchData.rawData.filter(dp => dp.source?.includes('Steam')),
        redditPosts: researchData.rawData.filter(dp => dp.source?.includes('Reddit')),
        youtubeVideos: researchData.rawData.filter(dp => dp.source?.includes('YouTube')),
        webResults: researchData.rawData.filter(dp => dp.source?.includes('Web')),
        rawgGames: researchData.rawData.filter(dp => dp.source?.includes('RAWG'))
      },
      analysis: {
        insights: {
          marketSize: {
            totalGamesInGenre: researchData.summary.competitiveAnalysis?.totalSimilarGames || 0,
            gamesInTop100: researchData.summary.similarGames?.filter(g => g.ratingsCount > 10000).length || 0
          },
          pricing: researchData.summary.marketStatistics?.priceRange ? {
            averagePrice: researchData.summary.marketStatistics.priceRange.average,
            medianPrice: researchData.summary.marketStatistics.priceRange.median,
            minPrice: researchData.summary.marketStatistics.priceRange.min,
            maxPrice: researchData.summary.marketStatistics.priceRange.max,
            priceDistribution: calculatePriceDistribution(researchData.rawData)
          } : null,
          reviews: {
            averagePositiveRatio: researchData.summary.competitiveAnalysis?.averageRating ? 
              Math.round(researchData.summary.competitiveAnalysis.averageRating * 20) : 70,
            gamesWithMostlyPositive: researchData.summary.similarGames?.filter(g => g.rating > 3.5).length || 0
          },
          topCompetitors: researchData.summary.competitiveAnalysis?.topCompetitors || [],
          communityInterest: {
            totalDiscussions: researchData.summary.communitySentiment?.totalDiscussions || 0,
            totalUpvotes: researchData.summary.communitySentiment?.averageScore * 
              (researchData.summary.communitySentiment?.totalDiscussions || 0) || 0
          },
          trendingTopics: researchData.summary.trendingTopics?.slice(0, 20).map(t => ({
            word: t.topic,
            count: t.frequency
          })) || [],
          youtubeCoverage: {
            totalVideosFound: researchData.rawData.filter(dp => dp.source?.includes('YouTube')).length,
            topChannels: extractTopChannels(researchData.rawData)
          },
          marketFitScore: aiAnalysis ? {
            score: aiAnalysis.overallScore,
            verdict: aiAnalysis.verdict,
            factors: report.scoringFactors || []
          } : report.overallScore ? {
            score: report.overallScore,
            verdict: report.overallScore >= 60 ? 'GOOD FIT' : 
                     report.overallScore >= 40 ? 'MODERATE FIT' : 'WEAK FIT',
            factors: report.scoringFactors || []
          } : { score: 50, verdict: 'MODERATE FIT', factors: [] },
          // AI-powered insights
          aiAnalysis: aiAnalysis || null
        }
      }
    };
    
    const finalScore = aiAnalysis?.overallScore || response.analysis.insights.marketFitScore.score;
    console.log(`[RESEARCH] Complete! Final Score: ${finalScore}/100`);
    console.log(`[RESEARCH] Verdict: ${aiAnalysis?.verdict || response.analysis.insights.marketFitScore.verdict}`);
    if (aiAnalysis?.summary) {
      console.log(`[RESEARCH] AI Summary: ${aiAnalysis.summary}`);
    }
    console.log(`${'='.repeat(60)}\n`);
    
    res.json(response);
  } catch (error) {
    console.error('[RESEARCH] Error:', error);
    console.error('[RESEARCH] Stack:', error.stack);
    res.status(500).json({ 
      error: 'Research failed', 
      message: error.message 
    });
  }
});

// Helper to calculate price distribution
function calculatePriceDistribution(dataPoints) {
  const prices = dataPoints
    .filter(dp => dp.data?.price && dp.data.price > 0)
    .map(dp => dp.data.price / 100);
  
  return {
    under5: prices.filter(p => p < 5).length,
    '5to10': prices.filter(p => p >= 5 && p < 10).length,
    '10to20': prices.filter(p => p >= 10 && p < 20).length,
    '20to30': prices.filter(p => p >= 20 && p < 30).length,
    over30: prices.filter(p => p >= 30).length
  };
}

// Helper to extract top YouTube channels
function extractTopChannels(dataPoints) {
  const channels = {};
  for (const dp of dataPoints) {
    if (dp.source?.includes('YouTube') && dp.data?.channel) {
      channels[dp.data.channel] = (channels[dp.data.channel] || 0) + 1;
    }
  }
  return Object.entries(channels)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([channel, videos]) => ({ channel, videos }));
}

// Error handling middleware for JSON parsing errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('JSON Parse Error:', err.message);
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  console.error('Server Error:', err);
  return res.status(500).json({ error: 'Internal server error' });
});

// Serve React app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// Global error handlers to prevent crashes - DO NOT EXIT
process.on('uncaughtException', (err) => {
  console.error('=== UNCAUGHT EXCEPTION ===');
  console.error('Message:', err.message);
  console.error('Stack:', err.stack);
  console.error('=========================');
  // Do NOT exit - keep the server running
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('=== UNHANDLED REJECTION ===');
  console.error('Reason:', reason);
  console.error('===========================');
  // Do NOT exit - keep the server running
});

// Prevent node from exiting due to no work
process.on('beforeExit', (code) => {
  console.error('beforeExit event with code:', code);
});

process.on('exit', (code) => {
  console.error('Process exit with code:', code);
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════════╗
║                                                                    ║
║   🎮 GAME VALIDATOR - World's Best Game Idea Validation Tool 🎮   ║
║                                                                    ║
║   Server running at: http://localhost:${PORT}                        ║
║                                                                    ║
║   API Endpoints:                                                   ║
║   • POST /api/validate     - Full validation analysis              ║
║   • GET  /api/genres       - All genre data with success rates     ║
║   • POST /api/competitors  - Find similar games                    ║
║                                                                    ║
╚══════════════════════════════════════════════════════════════════╝
  `);
});

export default app;
