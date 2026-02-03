/**
 * AI Analyzer - Uses Claude to provide intelligent market analysis
 * Takes raw research data and generates expert-level insights
 */

const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY || '';
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';

export async function analyzeWithClaude(gameTitle, genre, description, researchSummary) {
  console.log('[AI] Starting Claude analysis...');
  
  const prompt = buildAnalysisPrompt(gameTitle, genre, description, researchSummary);
  
  try {
    const response = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4000,
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('[AI] Claude API error:', error);
      throw new Error(`Claude API error: ${response.status}`);
    }

    const data = await response.json();
    const analysisText = data.content[0].text;
    
    console.log('[AI] Claude analysis complete');
    
    // Parse the structured response
    return parseAnalysisResponse(analysisText);
    
  } catch (error) {
    console.error('[AI] Analysis failed:', error.message);
    return getFallbackAnalysis(gameTitle, genre, researchSummary);
  }
}

function buildAnalysisPrompt(gameTitle, genre, description, summary) {
  // Prepare competitor data
  const topCompetitors = (summary.similarGames || []).slice(0, 15).map(g => ({
    name: g.name,
    rating: g.rating,
    reviews: g.ratingsCount || g.positive,
    price: g.price ? `$${(g.price / 100).toFixed(2)}` : 'Unknown'
  }));

  // Check if a game with this name already exists
  const existingGame = topCompetitors.find(g => 
    g.name?.toLowerCase().includes(gameTitle.toLowerCase()) ||
    gameTitle.toLowerCase().includes(g.name?.toLowerCase())
  );

  // Prepare market stats
  const marketStats = summary.marketStatistics || {};
  const communityData = summary.communitySentiment || {};
  const trendingTopics = (summary.trendingTopics || []).slice(0, 20).map(t => t.topic);

  return `You are an expert game market analyst evaluating a NEW GAME IDEA that someone wants to develop and release.

CRITICAL: You are evaluating whether a NEW indie developer should make this game. Consider:
- If a game with this EXACT NAME already exists (like "Fortnite", "Minecraft", etc.), the score should be VERY LOW (10-25) because you cannot compete with an established brand
- If the concept is too similar to a dominant player, that's a major risk
- You're advising someone spending months/years of their life on this - be realistic and honest

## NEW GAME IDEA BEING EVALUATED
Title: "${gameTitle}"
Genre: ${genre}
Description: ${description || 'Not provided'}

⚠️ IMPORTANT: Check if "${gameTitle}" or something very similar ALREADY EXISTS in the competitor list below. If so, this is a MAJOR RED FLAG - the developer cannot realistically compete with an established game using the same name/concept.

${existingGame ? `
🚨 WARNING: A game called "${existingGame.name}" already exists with ${existingGame.reviews?.toLocaleString() || 'many'} reviews!
This means the proposed game name/concept is already taken. Score should be LOW (10-30 max).
` : ''}

## MARKET RESEARCH DATA (${summary.categories?.games || 0} games analyzed)

### Top Competitors in Genre:
${JSON.stringify(topCompetitors, null, 2)}

### Market Statistics:
- Games analyzed: ${marketStats.gamesAnalyzed || 'Unknown'}
- Price range: ${marketStats.priceRange ? `$${marketStats.priceRange.min} - $${marketStats.priceRange.max} (avg: $${marketStats.priceRange.average})` : 'Unknown'}
- Average reviews per game: ${marketStats.reviewRange?.average || 'Unknown'}

### Community Sentiment (from ${communityData.totalDiscussions || 0} discussions):
- Average engagement score: ${communityData.averageScore || 'Unknown'}
- Hot topics: ${(communityData.hotTopics || []).slice(0, 10).map(t => t.topic).join(', ') || 'None found'}

### Trending Topics in Genre:
${trendingTopics.join(', ') || 'None found'}

### Competition Level:
${summary.competitiveAnalysis?.competitionLevel || 'Unknown'} (${summary.competitiveAnalysis?.totalSimilarGames || 0} similar games found)

---

Provide your analysis in this EXACT JSON format (no markdown, just raw JSON):

{
  "overallScore": <number 0-100>,
  "verdict": "<STRONG OPPORTUNITY | GOOD POTENTIAL | PROCEED WITH CAUTION | HIGH RISK | DO NOT PURSUE>",
  "summary": "<2-3 sentence executive summary>",
  "marketFit": {
    "score": <number 0-100>,
    "analysis": "<detailed market fit analysis>"
  },
  "competition": {
    "level": "<Low | Moderate | High | Very High>",
    "analysis": "<competition analysis with specific competitor mentions>",
    "differentiators": ["<suggested way to stand out>", "<another differentiator>", "<third differentiator>"]
  },
  "pricing": {
    "recommendedPrice": <number>,
    "priceRange": "<$X - $Y>",
    "reasoning": "<why this price point>"
  },
  "audience": {
    "primaryAudience": "<who will buy this>",
    "marketSize": "<estimated market size assessment>",
    "reachStrategy": "<how to reach them>"
  },
  "risks": [
    {"risk": "<specific risk>", "severity": "<Low | Medium | High>", "mitigation": "<how to address>"},
    {"risk": "<another risk>", "severity": "<severity>", "mitigation": "<mitigation>"}
  ],
  "opportunities": [
    {"opportunity": "<specific opportunity>", "impact": "<Low | Medium | High>"},
    {"opportunity": "<another opportunity>", "impact": "<impact>"}
  ],
  "keyInsights": [
    "<most important insight from the data>",
    "<second key insight>",
    "<third key insight>"
  ],
  "recommendations": [
    "<specific actionable recommendation>",
    "<second recommendation>",
    "<third recommendation>"
  ],
  "similarSuccessStories": ["<successful similar game and why it worked>", "<another example>"],
  "redFlags": ["<warning sign if any>"],
  "uniqueAngle": "<what makes this concept potentially special based on market gaps>"
}`;
}

function parseAnalysisResponse(text) {
  try {
    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error('No JSON found in response');
  } catch (error) {
    console.error('[AI] Failed to parse Claude response:', error.message);
    // Return the raw text as a fallback
    return {
      overallScore: 50,
      verdict: 'ANALYSIS PENDING',
      summary: text.substring(0, 500),
      rawAnalysis: text,
      parseError: true
    };
  }
}

function getFallbackAnalysis(gameTitle, genre, summary) {
  // Rule-based fallback if Claude fails
  let score = 50;
  const factors = [];

  const competitorCount = summary.competitiveAnalysis?.totalSimilarGames || 0;
  if (competitorCount > 100) {
    score -= 15;
    factors.push('Highly saturated market');
  } else if (competitorCount < 20) {
    score += 15;
    factors.push('Niche market opportunity');
  }

  const avgRating = summary.competitiveAnalysis?.averageRating || 3.5;
  if (avgRating < 3.5) {
    score += 10;
    factors.push('Room for quality improvement in genre');
  }

  return {
    overallScore: Math.max(0, Math.min(100, score)),
    verdict: score >= 60 ? 'GOOD POTENTIAL' : score >= 40 ? 'PROCEED WITH CAUTION' : 'HIGH RISK',
    summary: `Fallback analysis for ${gameTitle}. Claude API unavailable.`,
    keyInsights: factors,
    fallback: true
  };
}

export default { analyzeWithClaude };
