/**
 * Concept Analyzer - Uses LLM to deeply analyze game concepts
 * This is the CRITICAL piece that validates GAME QUALITY, not just market conditions
 */

// Use Groq API for fast LLM inference (Claude-style analysis)
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * Analyzes the game concept for quality, not just market fit
 */
export async function analyzeGameConcept(gameData) {
  const { title, genre, description, features } = gameData;
  
  const prompt = `You are a veteran game designer and market analyst with 20+ years of experience. You've worked on hit indie games and AAA titles. You must be BRUTALLY HONEST.

Analyze this game concept:
- Title: ${title}
- Genre: ${genre}
- Description: ${description || 'No description provided'}
- Features: ${features?.join(', ') || 'None specified'}

Evaluate these aspects and give scores from 0-100:

1. CORE LOOP QUALITY (0-100): Is the main gameplay loop inherently fun? Would a player enjoy doing this repeatedly?
   - Consider: Is there skill involved? Meaningful choices? Satisfying feedback?
   - RED FLAGS: Purely RNG with no player agency, repetitive clicking with no progression, watching numbers go up with no interaction

2. RETENTION POTENTIAL (0-100): Will players come back after their first session?
   - Consider: Progression systems, unlockables, social features, mastery curve
   - RED FLAGS: No progression, no goals, no reason to return

3. CONCEPT ORIGINALITY (0-100): Is this a fresh take or a generic clone?
   - Consider: Unique mechanics, interesting twist, underserved niche
   - RED FLAGS: "Like X but worse", no distinguishing features, nth iteration of saturated concept

4. DEPTH & COMPLEXITY (0-100): Is there enough depth to sustain interest?
   - Consider: Strategic depth, content variety, emergent gameplay
   - RED FLAGS: One-dimensional gameplay, exhaustible content quickly, no skill ceiling

5. EMOTIONAL HOOK (0-100): Does this create emotional engagement?
   - Consider: Theme resonance, player investment, memorable moments
   - RED FLAGS: Soulless mechanics, no theme connection, forgettable

6. STREAMABILITY (0-100): Would content creators want to play this?
   - Consider: Funny moments, dramatic tension, viewer engagement
   - RED FLAGS: Boring to watch, no reaction-worthy moments, visually uninteresting

7. RED FLAGS (list any major issues that would doom this game)

8. OVERALL CONCEPT QUALITY (0-100): Your honest assessment of whether this game should be made

Respond in this exact JSON format:
{
  "coreLoop": { "score": X, "reasoning": "...", "redFlags": [] },
  "retention": { "score": X, "reasoning": "...", "redFlags": [] },
  "originality": { "score": X, "reasoning": "...", "redFlags": [] },
  "depth": { "score": X, "reasoning": "...", "redFlags": [] },
  "emotionalHook": { "score": X, "reasoning": "...", "redFlags": [] },
  "streamability": { "score": X, "reasoning": "...", "redFlags": [] },
  "majorRedFlags": ["...", "..."],
  "overallQuality": { "score": X, "reasoning": "..." },
  "verdict": "GO" | "CAUTION" | "RETHINK" | "ABANDON",
  "suggestions": ["...", "..."]
}

BE HARSH. A dice rolling simulator to unlock skins should score VERY LOW on core loop (maybe 15-25). Generic platformer #47382 should score LOW on originality. Only give high scores to genuinely good, innovative, engaging concepts.`;

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: 'You are a brutally honest game design critic. You must identify bad game concepts and explain why they would fail. Never sugarcoat. Respond only in valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse LLM response as JSON');
    }
    
    const analysis = JSON.parse(jsonMatch[0]);
    
    // Calculate weighted concept score
    const conceptScore = Math.round(
      analysis.coreLoop.score * 0.25 +
      analysis.retention.score * 0.20 +
      analysis.originality.score * 0.15 +
      analysis.depth.score * 0.15 +
      analysis.emotionalHook.score * 0.10 +
      analysis.streamability.score * 0.15
    );
    
    return {
      success: true,
      conceptScore,
      analysis,
      dimensions: {
        coreLoop: analysis.coreLoop,
        retention: analysis.retention,
        originality: analysis.originality,
        depth: analysis.depth,
        emotionalHook: analysis.emotionalHook,
        streamability: analysis.streamability
      },
      redFlags: analysis.majorRedFlags || [],
      verdict: analysis.verdict,
      suggestions: analysis.suggestions || [],
      overallQuality: analysis.overallQuality
    };
    
  } catch (error) {
    console.error('Concept analysis error:', error);
    
    // Fallback to rule-based analysis if LLM fails
    return fallbackConceptAnalysis(gameData);
  }
}

/**
 * Fallback rule-based analysis when LLM is unavailable
 */
function fallbackConceptAnalysis(gameData) {
  const { title, description, features } = gameData;
  const descLower = (description || '').toLowerCase();
  const titleLower = (title || '').toLowerCase();
  
  let score = 50;
  const redFlags = [];
  const issues = [];
  
  // Detect obviously bad concepts
  const badPatterns = [
    { pattern: /roll.*dice|dice.*roll|rng.*unlock|random.*skin/i, penalty: -30, flag: 'Pure RNG with no gameplay depth' },
    { pattern: /click.*earn|tap.*get|idle.*collect/i, penalty: -15, flag: 'Minimal player agency' },
    { pattern: /collect.*skin|unlock.*cosmetic|gacha/i, penalty: -10, flag: 'Cosmetic-focused without core gameplay' },
    { pattern: /simulator #|game #\d|generic/i, penalty: -25, flag: 'Generic/numbered concept suggests lack of innovation' },
    { pattern: /like.*but|clone|copy/i, penalty: -20, flag: 'Derivative concept' }
  ];
  
  // Detect good patterns
  const goodPatterns = [
    { pattern: /strategic|strategy|tactical/i, bonus: 10, reason: 'Strategic depth' },
    { pattern: /co-?op|multiplayer|friends/i, bonus: 15, reason: 'Social/multiplayer elements' },
    { pattern: /story|narrative|character/i, bonus: 10, reason: 'Narrative engagement' },
    { pattern: /unique|innovative|twist|new take/i, bonus: 15, reason: 'Innovation signaling' },
    { pattern: /roguelike|procedural|endless/i, bonus: 10, reason: 'Replayability mechanics' }
  ];
  
  const fullText = `${titleLower} ${descLower}`;
  
  badPatterns.forEach(({ pattern, penalty, flag }) => {
    if (pattern.test(fullText)) {
      score += penalty;
      redFlags.push(flag);
    }
  });
  
  goodPatterns.forEach(({ pattern, bonus, reason }) => {
    if (pattern.test(fullText)) {
      score += bonus;
      issues.push(`✓ ${reason}`);
    }
  });
  
  // Check for features that indicate depth
  const goodFeatures = ['Multiplayer', 'Co-op', 'Story-Heavy', 'Roguelike Elements', 'Procedural Generation'];
  const badFeatures = ['Single Player Only']; // Not inherently bad but combined with other factors
  
  const hasGoodFeatures = features?.some(f => goodFeatures.includes(f));
  const hasOnlyBadFeatures = features?.length === 1 && badFeatures.includes(features[0]);
  
  if (hasGoodFeatures) score += 10;
  if (hasOnlyBadFeatures && redFlags.length > 0) score -= 10;
  
  // No description is a red flag
  if (!description || description.length < 20) {
    score -= 15;
    redFlags.push('Insufficient concept description - suggests underdeveloped idea');
  }
  
  score = Math.max(0, Math.min(100, score));
  
  let verdict = 'CAUTION';
  if (score >= 70) verdict = 'GO';
  else if (score < 40) verdict = 'RETHINK';
  if (score < 25) verdict = 'ABANDON';
  
  return {
    success: true,
    conceptScore: score,
    analysis: {
      method: 'rule-based fallback',
      note: 'LLM analysis unavailable, using pattern matching'
    },
    dimensions: {
      coreLoop: { score: score, reasoning: 'Rule-based estimate' },
      retention: { score: score, reasoning: 'Rule-based estimate' },
      originality: { score: Math.max(20, score - 10), reasoning: 'Rule-based estimate' },
      depth: { score: score, reasoning: 'Rule-based estimate' },
      emotionalHook: { score: 50, reasoning: 'Cannot assess without LLM' },
      streamability: { score: 50, reasoning: 'Cannot assess without LLM' }
    },
    redFlags,
    verdict,
    suggestions: redFlags.length > 0 
      ? ['Address the red flags identified', 'Add more depth to the core gameplay loop', 'Consider what makes players want to return']
      : ['Concept seems reasonable, validate with deeper analysis'],
    overallQuality: { score, reasoning: 'Rule-based analysis' }
  };
}

/**
 * Quick sanity check for obviously bad concepts
 * Returns penalty to apply to final score
 */
export function quickConceptCheck(gameData) {
  const { title, description } = gameData;
  const text = `${title} ${description}`.toLowerCase();
  
  const instantFails = [
    { pattern: /roll.*dice.*skin|dice.*unlock.*skin/i, penalty: 40, reason: 'Pure RNG cosmetic collection is not gameplay' },
    { pattern: /click.*number.*go.*up|number.*go.*up.*click/i, penalty: 35, reason: 'Idle mechanics without depth' },
    { pattern: /watch.*ad.*reward|reward.*watch.*ad/i, penalty: 50, reason: 'Ad-focused monetization over gameplay' }
  ];
  
  for (const { pattern, penalty, reason } of instantFails) {
    if (pattern.test(text)) {
      return { penalty, reason, triggered: true };
    }
  }
  
  return { penalty: 0, reason: null, triggered: false };
}

export default { analyzeGameConcept, quickConceptCheck };
