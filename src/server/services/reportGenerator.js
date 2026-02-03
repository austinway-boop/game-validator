/**
 * Report Generator
 * Transforms raw research data into actionable insights and recommendations
 */

export function generateReport(researchData, input) {
  const { title, genre, description, features = [] } = input;
  const { dataCollection, summary } = researchData;

  // Score each dimension based on actual research data
  const scores = calculateScores(summary, input);
  
  // Generate insights from the data
  const insights = generateInsights(summary, scores, input);
  
  // Generate warnings based on research findings
  const warnings = generateWarnings(summary, scores, input);
  
  // Generate recommendations
  const recommendations = generateRecommendations(summary, scores, insights, warnings, input);
  
  // Calculate overall score
  const overallScore = calculateOverallScore(scores);
  
  // Generate verdict
  const verdict = generateVerdict(overallScore, warnings, summary);

  return {
    title,
    timestamp: new Date().toISOString(),
    
    // Research metrics
    researchMetrics: {
      dataPointsCollected: dataCollection.totalDataPoints,
      targetDataPoints: dataCollection.target,
      percentOfTarget: dataCollection.percentOfTarget,
      researchDuration: researchData.duration,
      sourcesUsed: Object.keys(dataCollection.breakdown).filter(k => 
        dataCollection.breakdown[k].status === 'success'
      ).length,
      sourceBreakdown: dataCollection.breakdown
    },
    
    // Scores
    overallScore,
    rating: getOverallRating(overallScore),
    
    dimensions: {
      marketOpportunity: { score: scores.marketOpportunity, weight: 0.25 },
      competition: { score: scores.competition, weight: 0.20 },
      communityInterest: { score: scores.communityInterest, weight: 0.20 },
      mediaPresence: { score: scores.mediaPresence, weight: 0.15 },
      pricingViability: { score: scores.pricingViability, weight: 0.10 },
      timing: { score: scores.timing, weight: 0.10 }
    },
    
    // Research findings
    research: {
      similarGamesFound: summary.similarGames?.length || 0,
      topCompetitors: summary.competitiveAnalysis?.topCompetitors || [],
      competitionLevel: summary.competitiveAnalysis?.competitionLevel || 'Unknown',
      marketStats: summary.marketStatistics,
      trendingTopics: summary.trendingTopics?.slice(0, 20) || [],
      communitySentiment: summary.communitySentiment
    },
    
    // Insights
    insights: insights.slice(0, 10),
    warnings: warnings.slice(0, 10),
    
    // Recommendations
    recommendations: recommendations.slice(0, 15),
    
    // Verdict
    verdict,
    
    // Raw data reference
    dataReference: {
      totalDataPoints: dataCollection.totalDataPoints,
      categoriesBreakdown: summary.categories
    }
  };
}

function calculateScores(summary, input) {
  const scores = {
    marketOpportunity: 50,
    competition: 50,
    communityInterest: 50,
    mediaPresence: 50,
    pricingViability: 50,
    timing: 50
  };

  // Market Opportunity Score
  const similarGames = summary.similarGames?.length || 0;
  const competition = summary.competitiveAnalysis;
  
  if (competition) {
    if (competition.competitionLevel === 'Low') {
      scores.marketOpportunity = 80;
    } else if (competition.competitionLevel === 'Moderate') {
      scores.marketOpportunity = 65;
    } else if (competition.competitionLevel === 'High') {
      scores.marketOpportunity = 45;
    } else if (competition.competitionLevel === 'Very High') {
      scores.marketOpportunity = 30;
    }
    
    // Adjust based on average ratings in market
    if (competition.averageRating < 3.5) {
      scores.marketOpportunity += 15; // Room for quality
    } else if (competition.averageRating > 4.2) {
      scores.marketOpportunity -= 10; // High quality bar
    }
  }

  // Competition Score (inverted - lower competition = higher score)
  if (competition) {
    if (competition.totalSimilarGames < 10) {
      scores.competition = 85;
    } else if (competition.totalSimilarGames < 30) {
      scores.competition = 70;
    } else if (competition.totalSimilarGames < 50) {
      scores.competition = 55;
    } else if (competition.totalSimilarGames < 100) {
      scores.competition = 40;
    } else {
      scores.competition = 25;
    }
    
    // Adjust based on top competitor strength
    if (competition.topCompetitors?.length > 0) {
      const strongCompetitors = competition.topCompetitors.filter(c => 
        c.reviews > 10000 || (c.metacritic && c.metacritic > 80)
      );
      scores.competition -= strongCompetitors.length * 5;
    }
  }

  // Community Interest Score
  const community = summary.communitySentiment;
  if (community) {
    if (community.totalDiscussions > 200) {
      scores.communityInterest = 80;
    } else if (community.totalDiscussions > 100) {
      scores.communityInterest = 65;
    } else if (community.totalDiscussions > 50) {
      scores.communityInterest = 55;
    } else if (community.totalDiscussions > 20) {
      scores.communityInterest = 45;
    } else {
      scores.communityInterest = 35;
    }
    
    // Adjust based on engagement
    if (community.averageScore > 100) {
      scores.communityInterest += 10;
    }
    if (community.averageComments > 50) {
      scores.communityInterest += 10;
    }
  }

  // Media Presence Score
  const mediaCount = summary.categories?.media || 0;
  if (mediaCount > 150) {
    scores.mediaPresence = 80;
  } else if (mediaCount > 100) {
    scores.mediaPresence = 65;
  } else if (mediaCount > 50) {
    scores.mediaPresence = 55;
  } else if (mediaCount > 20) {
    scores.mediaPresence = 45;
  } else {
    scores.mediaPresence = 35;
  }

  // Pricing Viability Score
  const market = summary.marketStatistics;
  if (market?.priceRange) {
    // Good sign if there's a wide price range (room for different price points)
    const priceSpread = market.priceRange.max - market.priceRange.min;
    if (priceSpread > 30) {
      scores.pricingViability = 75;
    } else if (priceSpread > 15) {
      scores.pricingViability = 60;
    } else {
      scores.pricingViability = 45;
    }
    
    // Adjust based on average price
    if (market.priceRange.average >= 10 && market.priceRange.average <= 25) {
      scores.pricingViability += 10; // Sweet spot
    }
  }

  // Timing Score (based on trending topics)
  const trending = summary.trendingTopics || [];
  const genreLower = input.genre.toLowerCase();
  const genreTrending = trending.find(t => 
    t.topic.includes(genreLower) || genreLower.includes(t.topic)
  );
  
  if (genreTrending) {
    if (genreTrending.frequency > 50) {
      scores.timing = 85;
    } else if (genreTrending.frequency > 25) {
      scores.timing = 70;
    } else {
      scores.timing = 55;
    }
  }

  // Clamp all scores to 0-100
  for (const key of Object.keys(scores)) {
    scores[key] = Math.max(0, Math.min(100, scores[key]));
  }

  return scores;
}

function calculateOverallScore(scores) {
  const weights = {
    marketOpportunity: 0.25,
    competition: 0.20,
    communityInterest: 0.20,
    mediaPresence: 0.15,
    pricingViability: 0.10,
    timing: 0.10
  };

  let total = 0;
  for (const [key, weight] of Object.entries(weights)) {
    total += scores[key] * weight;
  }

  return Math.round(total);
}

function generateInsights(summary, scores, input) {
  const insights = [];

  // Market insights
  const competition = summary.competitiveAnalysis;
  if (competition) {
    insights.push({
      type: competition.competitionLevel === 'Low' || competition.competitionLevel === 'Moderate' ? 'positive' : 'warning',
      category: 'Market',
      message: `Competition level is ${competition.competitionLevel.toUpperCase()} with ${competition.totalSimilarGames} similar games found`,
      impact: 'HIGH',
      dataPoints: competition.totalSimilarGames
    });

    if (competition.topCompetitors?.length > 0) {
      const topCompetitor = competition.topCompetitors[0];
      insights.push({
        type: 'info',
        category: 'Competition',
        message: `Top competitor: "${topCompetitor.name}" with ${topCompetitor.reviews?.toLocaleString() || 'unknown'} reviews (Rating: ${topCompetitor.rating || 'N/A'})`,
        impact: 'HIGH',
        dataPoints: 1
      });
    }
  }

  // Community insights
  const community = summary.communitySentiment;
  if (community) {
    insights.push({
      type: community.totalDiscussions > 50 ? 'positive' : 'neutral',
      category: 'Community',
      message: `Found ${community.totalDiscussions} community discussions with avg ${community.averageComments} comments`,
      impact: 'MEDIUM',
      dataPoints: community.totalDiscussions
    });

    if (community.hotTopics?.length > 0) {
      const topTopic = community.hotTopics[0];
      insights.push({
        type: 'info',
        category: 'Trends',
        message: `Hottest discussion topic: "${topTopic.topic}" (${topTopic.mentions} mentions)`,
        impact: 'MEDIUM',
        dataPoints: community.hotTopics.length
      });
    }
  }

  // Market stats insights
  const market = summary.marketStatistics;
  if (market) {
    if (market.priceRange) {
      insights.push({
        type: 'info',
        category: 'Pricing',
        message: `Market price range: $${market.priceRange.min.toFixed(2)} - $${market.priceRange.max.toFixed(2)} (avg: $${market.priceRange.average.toFixed(2)})`,
        impact: 'HIGH',
        dataPoints: market.gamesAnalyzed
      });
    }

    if (market.reviewRange) {
      insights.push({
        type: 'info',
        category: 'Visibility',
        message: `Review range: ${market.reviewRange.min.toLocaleString()} - ${market.reviewRange.max.toLocaleString()} (median: ${market.reviewRange.median.toLocaleString()})`,
        impact: 'MEDIUM',
        dataPoints: market.gamesAnalyzed
      });
    }
  }

  // Trending topics
  const trending = summary.trendingTopics;
  if (trending?.length > 0) {
    const top5 = trending.slice(0, 5).map(t => t.topic);
    insights.push({
      type: 'info',
      category: 'Trends',
      message: `Top trending topics: ${top5.join(', ')}`,
      impact: 'MEDIUM',
      dataPoints: trending.length
    });
  }

  // Similar games insight
  const similarGames = summary.similarGames;
  if (similarGames?.length > 0) {
    const successfulGames = similarGames.filter(g => 
      (g.rating && g.rating > 4) || (g.metacritic && g.metacritic > 80)
    );
    
    if (successfulGames.length > 0) {
      insights.push({
        type: 'positive',
        category: 'Validation',
        message: `${successfulGames.length} successful games (>80 metacritic or >4.0 rating) found in similar space`,
        impact: 'HIGH',
        dataPoints: successfulGames.length
      });
    }
  }

  return insights;
}

function generateWarnings(summary, scores, input) {
  const warnings = [];

  // Competition warnings
  if (scores.competition < 40) {
    warnings.push({
      type: 'critical',
      category: 'Competition',
      message: `HIGHLY COMPETITIVE MARKET: ${summary.competitiveAnalysis?.totalSimilarGames || 'Many'} similar games detected. Differentiation is critical.`,
      impact: 'CRITICAL',
      dataPoints: summary.competitiveAnalysis?.totalSimilarGames
    });
  }

  // Top competitor warnings
  const topCompetitors = summary.competitiveAnalysis?.topCompetitors || [];
  const dominantCompetitors = topCompetitors.filter(c => c.reviews > 50000);
  
  if (dominantCompetitors.length > 0) {
    warnings.push({
      type: 'warning',
      category: 'Competition',
      message: `${dominantCompetitors.length} dominant competitor(s) with 50K+ reviews: ${dominantCompetitors.map(c => c.name).join(', ')}`,
      impact: 'HIGH',
      dataPoints: dominantCompetitors.length
    });
  }

  // Low community interest warning
  if (scores.communityInterest < 40) {
    warnings.push({
      type: 'warning',
      category: 'Market Interest',
      message: `Low community discussion volume detected. Consider if there's sufficient demand.`,
      impact: 'HIGH',
      dataPoints: summary.communitySentiment?.totalDiscussions || 0
    });
  }

  // Pricing concerns
  const market = summary.marketStatistics;
  if (market?.priceRange?.average < 5) {
    warnings.push({
      type: 'warning',
      category: 'Pricing',
      message: `Low average market price ($${market.priceRange.average.toFixed(2)}). May indicate race-to-bottom pricing.`,
      impact: 'MEDIUM',
      dataPoints: market.gamesAnalyzed
    });
  }

  // Low media presence
  if (scores.mediaPresence < 40) {
    warnings.push({
      type: 'info',
      category: 'Visibility',
      message: `Limited media/streaming presence in this genre. May require stronger marketing effort.`,
      impact: 'MEDIUM',
      dataPoints: summary.categories?.media || 0
    });
  }

  return warnings;
}

function generateRecommendations(summary, scores, insights, warnings, input) {
  const recommendations = [];

  // Overall score-based recommendations
  const overallScore = calculateOverallScore(scores);
  
  if (overallScore >= 70) {
    recommendations.push({
      priority: 'HIGH',
      action: 'PROCEED WITH DEVELOPMENT',
      message: 'Research indicates favorable market conditions. Move to prototyping phase.',
      rationale: `Overall research score: ${overallScore}/100 based on ${summary.categories ? Object.values(summary.categories).reduce((a, b) => a + b, 0) : 0} data points`,
      timeframe: 'Immediate'
    });
  } else if (overallScore >= 50) {
    recommendations.push({
      priority: 'MEDIUM',
      action: 'PROCEED WITH CAUTION',
      message: 'Research shows moderate opportunity. Validate with quick prototype before full commitment.',
      rationale: `Overall research score: ${overallScore}/100 - some risk factors identified`,
      timeframe: 'Immediate'
    });
  } else {
    recommendations.push({
      priority: 'HIGH',
      action: 'CONSIDER PIVOT',
      message: 'Research indicates significant challenges. Review findings and consider pivoting.',
      rationale: `Overall research score: ${overallScore}/100 - multiple risk factors`,
      timeframe: 'Before development'
    });
  }

  // Competition-based recommendations
  if (scores.competition < 50) {
    const topCompetitors = summary.competitiveAnalysis?.topCompetitors || [];
    recommendations.push({
      priority: 'HIGH',
      action: 'DIFFERENTIATION STRATEGY',
      message: `Analyze top ${Math.min(5, topCompetitors.length)} competitors and identify gaps: ${topCompetitors.slice(0, 3).map(c => c.name).join(', ')}`,
      rationale: `${summary.competitiveAnalysis?.totalSimilarGames} similar games found - standing out is critical`,
      timeframe: 'Pre-development'
    });
  }

  // Community-based recommendations
  if (summary.communitySentiment?.hotTopics?.length > 0) {
    const topics = summary.communitySentiment.hotTopics.slice(0, 5);
    recommendations.push({
      priority: 'MEDIUM',
      action: 'ALIGN WITH COMMUNITY INTERESTS',
      message: `Ensure game addresses trending topics: ${topics.map(t => t.topic).join(', ')}`,
      rationale: 'Community discussions reveal player interests',
      timeframe: 'Design phase'
    });
  }

  // Pricing recommendations
  const market = summary.marketStatistics;
  if (market?.priceRange) {
    recommendations.push({
      priority: 'MEDIUM',
      action: 'PRICE POSITIONING',
      message: `Consider pricing between $${Math.max(4.99, market.priceRange.min).toFixed(2)} - $${Math.min(29.99, market.priceRange.max).toFixed(2)} based on market research`,
      rationale: `Market average: $${market.priceRange.average.toFixed(2)}, median: $${market.priceRange.median.toFixed(2)}`,
      timeframe: 'Pre-launch'
    });
  }

  // Marketing recommendations
  recommendations.push({
    priority: 'MEDIUM',
    action: 'BUILD STEAM PAGE EARLY',
    message: 'Create Coming Soon page to start collecting wishlists and validate organic interest',
    rationale: 'Wishlist velocity is a key validation metric',
    timeframe: 'After prototype'
  });

  // Based on similar games
  const similarGames = summary.similarGames;
  if (similarGames?.length > 0) {
    const topGame = similarGames[0];
    recommendations.push({
      priority: 'MEDIUM',
      action: 'COMPETITIVE ANALYSIS',
      message: `Deep-dive analysis recommended for "${topGame.name}" - study reviews to understand player expectations`,
      rationale: 'Learning from successful competitors reduces risk',
      timeframe: 'Pre-development'
    });
  }

  // Reddit/Community recommendations
  if (scores.communityInterest > 50) {
    recommendations.push({
      priority: 'LOW',
      action: 'COMMUNITY ENGAGEMENT',
      message: 'Active Reddit communities found - consider posting devlogs to r/gamedev and r/indiegaming',
      rationale: `${summary.communitySentiment?.totalDiscussions || 0} discussions found showing community interest`,
      timeframe: 'During development'
    });
  }

  return recommendations;
}

function generateVerdict(overallScore, warnings, summary) {
  const criticalWarnings = warnings.filter(w => w.impact === 'CRITICAL').length;
  const dataPoints = summary.categories ? 
    Object.values(summary.categories).reduce((a, b) => a + b, 0) : 0;

  if (overallScore >= 75 && criticalWarnings === 0) {
    return {
      decision: 'GO',
      emoji: '🟢',
      message: `Strong research indicators across ${dataPoints} data points. Proceed with development.`,
      confidence: 'HIGH',
      dataBackedBy: dataPoints
    };
  } else if (overallScore >= 55 && criticalWarnings <= 1) {
    return {
      decision: 'GO WITH CAUTION',
      emoji: '🟡',
      message: `Moderate opportunity detected. Validate with prototype before full commitment.`,
      confidence: 'MEDIUM',
      dataBackedBy: dataPoints
    };
  } else if (overallScore >= 40) {
    return {
      decision: 'PIVOT OR VALIDATE',
      emoji: '🟠',
      message: `Significant risks identified. Consider pivoting or extensive market validation.`,
      confidence: 'LOW',
      dataBackedBy: dataPoints
    };
  } else {
    return {
      decision: 'DO NOT PROCEED',
      emoji: '🔴',
      message: `Research indicates high risk of failure. Strongly recommend pivoting.`,
      confidence: 'HIGH',
      dataBackedBy: dataPoints
    };
  }
}

function getOverallRating(score) {
  if (score >= 80) return { label: 'EXCELLENT OPPORTUNITY', color: '#22c55e', emoji: '🟢' };
  if (score >= 65) return { label: 'GOOD OPPORTUNITY', color: '#84cc16', emoji: '🟡' };
  if (score >= 50) return { label: 'MODERATE RISK', color: '#eab308', emoji: '🟡' };
  if (score >= 35) return { label: 'HIGH RISK', color: '#f97316', emoji: '🟠' };
  return { label: 'VERY HIGH RISK', color: '#ef4444', emoji: '🔴' };
}

export default { generateReport };
