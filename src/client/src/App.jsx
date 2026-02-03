import React, { useState } from 'react';

function App() {
  const [gameTitle, setGameTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const genres = [
    'horror', 'roguelike', 'survival', 'idle', 'rpg', 'strategy', 
    'simulation', 'platformer', 'puzzle', 'shooter', 'coop', 'multiplayer',
    'action', 'adventure', 'racing', 'sports', 'fighting'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!gameTitle || !genre) return;
    
    setLoading(true);
    setError(null);
    setResults(null);
    setProgress({ message: 'Starting research...', dataPoints: 0, elapsed: 0 });

    const startTime = Date.now();
    const timer = setInterval(() => {
      setProgress(p => p ? { ...p, elapsed: Math.round((Date.now() - startTime) / 1000) } : null);
    }, 1000);

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameTitle, genre, description })
      });

      clearInterval(timer);

      if (!response.ok) {
        throw new Error('Research failed');
      }

      const data = await response.json();
      console.log('Results:', data); // Debug
      setResults(data);
      setProgress(null);
    } catch (err) {
      clearInterval(timer);
      setError(err.message);
      setProgress(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: '#0a0a0f', 
      color: '#e0e0e0',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: '2rem'
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        
        <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h1 style={{ 
            fontSize: '2.5rem', 
            fontWeight: 'bold',
            background: 'linear-gradient(90deg, #3b82f6, #10b981)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: '0.5rem'
          }}>
            🎮 Game Market Validator
          </h1>
          <p style={{ color: '#888', fontSize: '1rem' }}>
            AI-powered market analysis with real data
          </p>
        </header>

        {!results && (
          <div style={{
            backgroundColor: '#12121a',
            borderRadius: '12px',
            padding: '2rem',
            maxWidth: '500px',
            margin: '0 auto'
          }}>
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#aaa' }}>
                  Game Concept Name
                </label>
                <input
                  type="text"
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  placeholder="e.g., Haunted Moving Company"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    backgroundColor: '#1a1a24',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem',
                    boxSizing: 'border-box'
                  }}
                  required
                />
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#aaa' }}>
                  Primary Genre
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    backgroundColor: '#1a1a24',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem',
                    boxSizing: 'border-box'
                  }}
                  required
                >
                  <option value="">Select genre...</option>
                  {genres.map(g => (
                    <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: '#aaa' }}>
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your game concept..."
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    backgroundColor: '#1a1a24',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '1rem',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !gameTitle || !genre}
                style={{
                  width: '100%',
                  padding: '1rem',
                  backgroundColor: loading ? '#333' : '#3b82f6',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '1rem',
                  fontWeight: 'bold',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? '🔍 Analyzing...' : '🚀 Analyze Market'}
              </button>
            </form>

            {progress && (
              <div style={{ marginTop: '2rem', textAlign: 'center' }}>
                <div style={{ 
                  width: '40px', 
                  height: '40px', 
                  border: '3px solid #333',
                  borderTopColor: '#3b82f6',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 1rem'
                }} />
                <p style={{ color: '#888', marginBottom: '0.5rem' }}>Gathering market data...</p>
                <p style={{ color: '#666', fontSize: '0.875rem' }}>
                  Time: {Math.floor(progress.elapsed / 60)}m {progress.elapsed % 60}s
                </p>
                <p style={{ color: '#555', fontSize: '0.75rem', marginTop: '1rem' }}>
                  Collecting from Steam, Reddit, YouTube...
                </p>
              </div>
            )}

            {error && (
              <div style={{ 
                marginTop: '1rem', 
                padding: '1rem', 
                backgroundColor: '#331111', 
                borderRadius: '8px',
                color: '#ff6b6b'
              }}>
                Error: {error}
              </div>
            )}
          </div>
        )}

        {results && (
          <div>
            <button
              onClick={() => setResults(null)}
              style={{
                marginBottom: '2rem',
                padding: '0.5rem 1rem',
                backgroundColor: '#333',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              ← New Analysis
            </button>

            <ResultsDisplay results={results} />
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        input, select, textarea, button {
          outline: none;
        }
        input:focus, select:focus, textarea:focus {
          border-color: #3b82f6;
        }
      `}</style>
    </div>
  );
}

function ResultsDisplay({ results }) {
  const { metadata, analysis } = results;
  const insights = analysis?.insights || {};
  const ai = insights.aiAnalysis || {};

  // Get score from AI analysis or fallback
  const score = ai.overallScore || insights.marketFitScore?.score || 50;
  const verdict = ai.verdict || insights.marketFitScore?.verdict || 'Unknown';
  const summary = ai.summary || 'Analysis complete.';

  // Score color
  const getScoreColor = (s) => {
    if (s >= 70) return '#10b981';
    if (s >= 50) return '#f59e0b';
    if (s >= 30) return '#f97316';
    return '#ef4444';
  };

  const getScoreBg = (s) => {
    if (s >= 70) return '#0d3320';
    if (s >= 50) return '#332d0d';
    if (s >= 30) return '#33200d';
    return '#330d0d';
  };

  return (
    <div>
      {/* Main Score Card */}
      <div style={{
        backgroundColor: '#12121a',
        borderRadius: '12px',
        padding: '2rem',
        marginBottom: '1.5rem',
        textAlign: 'center'
      }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
          {metadata?.gameTitle || 'Game'} - {metadata?.genre || 'Unknown'}
        </h2>
        <p style={{ color: '#888', marginBottom: '1.5rem' }}>
          {metadata?.totalDataPoints?.toLocaleString() || 0} data points analyzed in {metadata?.durationFormatted || '0s'}
        </p>
        
        <div style={{
          display: 'inline-block',
          padding: '1.5rem 3rem',
          backgroundColor: getScoreBg(score),
          borderRadius: '12px',
          marginBottom: '1.5rem'
        }}>
          <div style={{ fontSize: '3.5rem', fontWeight: 'bold', color: getScoreColor(score) }}>
            {score}/100
          </div>
          <div style={{ 
            fontSize: '1.25rem', 
            fontWeight: 'bold',
            color: getScoreColor(score),
            textTransform: 'uppercase'
          }}>
            {verdict}
          </div>
        </div>

        {/* AI Summary */}
        <div style={{
          backgroundColor: '#1a1a24',
          padding: '1.5rem',
          borderRadius: '8px',
          textAlign: 'left',
          marginTop: '1rem'
        }}>
          <h3 style={{ color: '#3b82f6', marginBottom: '0.5rem', fontSize: '0.875rem', textTransform: 'uppercase' }}>
            🤖 AI Analysis
          </h3>
          <p style={{ color: '#ccc', lineHeight: '1.6' }}>{summary}</p>
        </div>
      </div>

      {/* Market Fit Analysis */}
      {ai.marketFit && (
        <Section title="📊 Market Fit">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{
              fontSize: '2rem',
              fontWeight: 'bold',
              color: getScoreColor(ai.marketFit.score)
            }}>
              {ai.marketFit.score}/100
            </div>
          </div>
          <p style={{ color: '#aaa', lineHeight: '1.6' }}>{ai.marketFit.analysis}</p>
        </Section>
      )}

      {/* Competition */}
      {ai.competition && (
        <Section title="⚔️ Competition Analysis">
          <div style={{
            display: 'inline-block',
            padding: '0.5rem 1rem',
            backgroundColor: ai.competition.level === 'Low' ? '#0d3320' : 
                            ai.competition.level === 'Moderate' ? '#332d0d' : '#330d0d',
            borderRadius: '6px',
            marginBottom: '1rem'
          }}>
            <span style={{ fontWeight: 'bold' }}>Competition Level: {ai.competition.level}</span>
          </div>
          <p style={{ color: '#aaa', lineHeight: '1.6', marginBottom: '1rem' }}>{ai.competition.analysis}</p>
          
          {ai.competition.differentiators?.length > 0 && (
            <>
              <h4 style={{ color: '#10b981', marginBottom: '0.5rem' }}>Ways to Stand Out:</h4>
              <ul style={{ color: '#aaa', paddingLeft: '1.5rem' }}>
                {ai.competition.differentiators.map((d, i) => (
                  <li key={i} style={{ marginBottom: '0.5rem' }}>{d}</li>
                ))}
              </ul>
            </>
          )}
        </Section>
      )}

      {/* Pricing */}
      {ai.pricing && (
        <Section title="💰 Pricing Recommendation">
          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: '#888', fontSize: '0.875rem' }}>Recommended Price</div>
              <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#10b981' }}>
                ${ai.pricing.recommendedPrice}
              </div>
            </div>
            <div>
              <div style={{ color: '#888', fontSize: '0.875rem' }}>Market Range</div>
              <div style={{ fontSize: '1.5rem', color: '#fff' }}>
                {ai.pricing.priceRange}
              </div>
            </div>
          </div>
          <p style={{ color: '#aaa', marginTop: '1rem' }}>{ai.pricing.reasoning}</p>
        </Section>
      )}

      {/* Audience */}
      {ai.audience && (
        <Section title="👥 Target Audience">
          <div style={{ display: 'grid', gap: '1rem' }}>
            <div>
              <div style={{ color: '#888', fontSize: '0.875rem' }}>Primary Audience</div>
              <div style={{ color: '#fff', fontSize: '1.125rem' }}>{ai.audience.primaryAudience}</div>
            </div>
            <div>
              <div style={{ color: '#888', fontSize: '0.875rem' }}>Market Size</div>
              <div style={{ color: '#fff' }}>{ai.audience.marketSize}</div>
            </div>
            <div>
              <div style={{ color: '#888', fontSize: '0.875rem' }}>How to Reach Them</div>
              <div style={{ color: '#aaa' }}>{ai.audience.reachStrategy}</div>
            </div>
          </div>
        </Section>
      )}

      {/* Risks */}
      {ai.risks?.length > 0 && (
        <Section title="⚠️ Risks">
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {ai.risks.map((r, i) => (
              <div key={i} style={{
                padding: '1rem',
                backgroundColor: '#1a1a24',
                borderRadius: '8px',
                borderLeft: `4px solid ${r.severity === 'High' ? '#ef4444' : r.severity === 'Medium' ? '#f59e0b' : '#888'}`
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 'bold', color: '#fff' }}>{r.risk}</span>
                  <span style={{
                    padding: '0.25rem 0.5rem',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    backgroundColor: r.severity === 'High' ? '#330d0d' : r.severity === 'Medium' ? '#332d0d' : '#1a1a24',
                    color: r.severity === 'High' ? '#ef4444' : r.severity === 'Medium' ? '#f59e0b' : '#888'
                  }}>
                    {r.severity}
                  </span>
                </div>
                <div style={{ color: '#888', fontSize: '0.875rem' }}>
                  <strong>Mitigation:</strong> {r.mitigation}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Opportunities */}
      {ai.opportunities?.length > 0 && (
        <Section title="✨ Opportunities">
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {ai.opportunities.map((o, i) => (
              <div key={i} style={{
                padding: '1rem',
                backgroundColor: '#1a1a24',
                borderRadius: '8px',
                borderLeft: `4px solid ${o.impact === 'High' ? '#10b981' : o.impact === 'Medium' ? '#3b82f6' : '#888'}`
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#fff' }}>{o.opportunity}</span>
                  <span style={{
                    padding: '0.25rem 0.5rem',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    backgroundColor: o.impact === 'High' ? '#0d3320' : '#1a1a24',
                    color: o.impact === 'High' ? '#10b981' : '#888'
                  }}>
                    {o.impact} Impact
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Key Insights */}
      {ai.keyInsights?.length > 0 && (
        <Section title="💡 Key Insights">
          <ul style={{ color: '#aaa', paddingLeft: '1.5rem' }}>
            {ai.keyInsights.map((insight, i) => (
              <li key={i} style={{ marginBottom: '0.75rem', lineHeight: '1.5' }}>{insight}</li>
            ))}
          </ul>
        </Section>
      )}

      {/* Recommendations */}
      {ai.recommendations?.length > 0 && (
        <Section title="📋 Recommendations">
          <ol style={{ color: '#aaa', paddingLeft: '1.5rem' }}>
            {ai.recommendations.map((rec, i) => (
              <li key={i} style={{ marginBottom: '0.75rem', lineHeight: '1.5' }}>{rec}</li>
            ))}
          </ol>
        </Section>
      )}

      {/* Similar Success Stories */}
      {ai.similarSuccessStories?.length > 0 && (
        <Section title="🏆 Similar Success Stories">
          <ul style={{ color: '#aaa', paddingLeft: '1.5rem' }}>
            {ai.similarSuccessStories.map((story, i) => (
              <li key={i} style={{ marginBottom: '0.75rem' }}>{story}</li>
            ))}
          </ul>
        </Section>
      )}

      {/* Red Flags */}
      {ai.redFlags?.length > 0 && (
        <Section title="🚩 Red Flags">
          <ul style={{ color: '#ef4444', paddingLeft: '1.5rem' }}>
            {ai.redFlags.map((flag, i) => (
              <li key={i} style={{ marginBottom: '0.5rem' }}>{flag}</li>
            ))}
          </ul>
        </Section>
      )}

      {/* Unique Angle */}
      {ai.uniqueAngle && (
        <Section title="🎯 Unique Angle">
          <p style={{ color: '#10b981', fontSize: '1.125rem', lineHeight: '1.6' }}>
            {ai.uniqueAngle}
          </p>
        </Section>
      )}

      {/* Top Competitors from data */}
      {insights.topCompetitors?.length > 0 && (
        <Section title="🎮 Top Competitors Found">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #333' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem', color: '#888' }}>Game</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem', color: '#888' }}>Reviews</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem', color: '#888' }}>Rating</th>
                </tr>
              </thead>
              <tbody>
                {insights.topCompetitors.slice(0, 10).map((c, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #222' }}>
                    <td style={{ padding: '0.75rem', color: '#fff' }}>{c.name}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', color: '#888' }}>
                      {(c.reviews || 0).toLocaleString()}
                    </td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', color: '#10b981' }}>
                      {c.rating || c.metacritic || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Data Sources */}
      <Section title="📊 Data Sources">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {metadata?.collectors && Object.entries(metadata.collectors).map(([name, data]) => (
            <div key={name} style={{
              padding: '0.5rem 1rem',
              backgroundColor: data.status === 'success' ? '#0d3320' : '#330d0d',
              borderRadius: '6px',
              fontSize: '0.875rem'
            }}>
              {name}: {data.count || 0} pts
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{
      backgroundColor: '#12121a',
      borderRadius: '12px',
      padding: '1.5rem',
      marginBottom: '1.5rem'
    }}>
      <h3 style={{ 
        fontSize: '1.125rem', 
        marginBottom: '1rem',
        color: '#fff'
      }}>{title}</h3>
      {children}
    </div>
  );
}

export default App;
