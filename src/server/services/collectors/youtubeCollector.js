/**
 * YouTube Data Collector
 * Uses YouTube's public data to gather:
 * - Game trailers and gameplay videos
 * - View counts and engagement
 * - Channel data for gaming YouTubers
 * - Trending gaming content
 */

// YouTube public search (no API key needed for basic info)
const YOUTUBE_SEARCH = 'https://www.youtube.com/results';
const YOUTUBE_CHANNEL = 'https://www.youtube.com';

export async function collectYouTubeData(gameTitle, genre, description, onProgress) {
  const dataPoints = [];
  const log = (msg) => {
    console.log(`[YOUTUBE] ${msg}`);
    if (onProgress) onProgress({ source: 'YouTube', message: msg, count: dataPoints.length });
  };

  log('Starting YouTube data collection...');

  const keywords = extractKeywords(gameTitle, description, genre);

  try {
    // 1. Search for genre gameplay videos
    log(`Searching for ${genre} gameplay videos...`);
    const genreVideos = await searchYouTube(`${genre} indie game gameplay 2024`);
    
    for (const video of genreVideos) {
      dataPoints.push({
        type: 'genre_gameplay',
        source: 'YouTube',
        data: video
      });
    }
    log(`Found ${genreVideos.length} genre gameplay videos`);

    await new Promise(r => setTimeout(r, 2000));

    // 2. Search for similar game reviews
    log(`Searching for ${genre} game reviews...`);
    const reviewVideos = await searchYouTube(`${genre} indie game review`);
    
    for (const video of reviewVideos) {
      dataPoints.push({
        type: 'game_review',
        source: 'YouTube',
        data: video
      });
    }
    log(`Found ${reviewVideos.length} review videos`);

    await new Promise(r => setTimeout(r, 2000));

    // 3. Search with title keywords
    for (const keyword of keywords.slice(0, 3)) {
      log(`Searching for ${keyword} game content...`);
      try {
        const keywordVideos = await searchYouTube(`${keyword} game indie`);
        
        for (const video of keywordVideos) {
          dataPoints.push({
            type: 'keyword_video',
            source: 'YouTube',
            keyword: keyword,
            data: video
          });
        }
        await new Promise(r => setTimeout(r, 2000));
      } catch (error) {
        log(`Keyword search failed for ${keyword}`);
      }
    }

    // 4. Search for dev logs and making-of content
    log('Searching for devlog content...');
    const devlogVideos = await searchYouTube(`${genre} game devlog`);
    
    for (const video of devlogVideos) {
      dataPoints.push({
        type: 'devlog',
        source: 'YouTube',
        data: video
      });
    }

    await new Promise(r => setTimeout(r, 2000));

    // 5. Search for streamer/let's play content
    log('Searching for streamer content...');
    const streamerVideos = await searchYouTube(`${genre} indie game let's play`);
    
    for (const video of streamerVideos) {
      dataPoints.push({
        type: 'lets_play',
        source: 'YouTube',
        data: video
      });
    }

    await new Promise(r => setTimeout(r, 2000));

    // 6. Search for "hidden gem" type content
    log('Searching for discovery content...');
    const hiddenGemVideos = await searchYouTube(`${genre} hidden gem indie game`);
    
    for (const video of hiddenGemVideos) {
      dataPoints.push({
        type: 'hidden_gem_feature',
        source: 'YouTube',
        data: video
      });
    }

    await new Promise(r => setTimeout(r, 2000));

    // 7. Search for analysis/critique content
    log('Searching for analysis content...');
    const analysisVideos = await searchYouTube(`${genre} game analysis why`);
    
    for (const video of analysisVideos) {
      dataPoints.push({
        type: 'analysis',
        source: 'YouTube',
        data: video
      });
    }

    // 8. Get trending gaming content
    log('Fetching trending gaming content...');
    const trendingVideos = await searchYouTube('indie game 2024 must play');
    
    for (const video of trendingVideos) {
      dataPoints.push({
        type: 'trending',
        source: 'YouTube',
        data: video
      });
    }

    // 9. Search for marketing/trailer analysis
    log('Searching for marketing insights...');
    const marketingVideos = await searchYouTube('indie game trailer tips marketing');
    
    for (const video of marketingVideos) {
      dataPoints.push({
        type: 'marketing_insight',
        source: 'YouTube',
        data: video
      });
    }

    // 10. Compile YouTube statistics
    log('Analyzing YouTube data...');
    const analysis = analyzeYouTubeData(dataPoints);
    dataPoints.push({
      type: 'youtube_analysis',
      source: 'YouTube Analysis',
      data: analysis
    });

    log(`YouTube collection complete: ${dataPoints.length} data points`);

  } catch (error) {
    log(`Error during YouTube collection: ${error.message}`);
  }

  return {
    source: 'YouTube',
    dataPoints,
    count: dataPoints.length,
    timestamp: new Date().toISOString()
  };
}

async function searchYouTube(query) {
  const videos = [];
  
  try {
    // Fetch YouTube search page
    const url = `${YOUTUBE_SEARCH}?search_query=${encodeURIComponent(query)}`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    
    if (!response.ok) {
      console.log(`[YOUTUBE] Search failed with status ${response.status}`);
      return [];
    }
    
    const html = await response.text();
    
    // Parse video data from initial data JSON
    const initialDataMatch = html.match(/var ytInitialData = ({.+?});<\/script>/);
    
    if (initialDataMatch) {
      try {
        const data = JSON.parse(initialDataMatch[1]);
        const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
        
        if (contents) {
          for (const section of contents) {
            const items = section.itemSectionRenderer?.contents || [];
            
            for (const item of items) {
              const videoRenderer = item.videoRenderer;
              
              if (videoRenderer) {
                videos.push({
                  videoId: videoRenderer.videoId,
                  title: videoRenderer.title?.runs?.[0]?.text || '',
                  channel: videoRenderer.ownerText?.runs?.[0]?.text || '',
                  channelUrl: videoRenderer.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '',
                  views: parseViewCount(videoRenderer.viewCountText?.simpleText || videoRenderer.viewCountText?.runs?.[0]?.text || ''),
                  viewsText: videoRenderer.viewCountText?.simpleText || videoRenderer.viewCountText?.runs?.[0]?.text || '',
                  publishedTime: videoRenderer.publishedTimeText?.simpleText || '',
                  duration: videoRenderer.lengthText?.simpleText || '',
                  thumbnail: videoRenderer.thumbnail?.thumbnails?.[0]?.url || '',
                  url: `https://www.youtube.com/watch?v=${videoRenderer.videoId}`
                });
              }
            }
          }
        }
      } catch (parseError) {
        console.log(`[YOUTUBE] JSON parse error: ${parseError.message}`);
      }
    }
    
    // Fallback: regex parsing
    if (videos.length === 0) {
      const videoIdRegex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
      const titleRegex = /"title":{"runs":\[{"text":"([^"]+)"}/g;
      
      let match;
      const videoIds = [];
      while ((match = videoIdRegex.exec(html)) !== null) {
        if (!videoIds.includes(match[1])) {
          videoIds.push(match[1]);
        }
      }
      
      const titles = [];
      while ((match = titleRegex.exec(html)) !== null) {
        titles.push(match[1]);
      }
      
      for (let i = 0; i < Math.min(videoIds.length, titles.length, 20); i++) {
        videos.push({
          videoId: videoIds[i],
          title: titles[i],
          url: `https://www.youtube.com/watch?v=${videoIds[i]}`
        });
      }
    }
    
  } catch (error) {
    console.log(`[YOUTUBE] Search error: ${error.message}`);
  }
  
  return videos.slice(0, 25);
}

function parseViewCount(viewText) {
  if (!viewText) return 0;
  
  const cleaned = viewText.replace(/[^0-9KMB.]/gi, '');
  
  if (cleaned.includes('K')) {
    return Math.round(parseFloat(cleaned) * 1000);
  } else if (cleaned.includes('M')) {
    return Math.round(parseFloat(cleaned) * 1000000);
  } else if (cleaned.includes('B')) {
    return Math.round(parseFloat(cleaned) * 1000000000);
  }
  
  return parseInt(cleaned) || 0;
}

function analyzeYouTubeData(dataPoints) {
  const videos = dataPoints.filter(dp => dp.data?.videoId);
  
  // View count analysis
  const viewCounts = videos.map(v => v.data.views || 0).filter(v => v > 0);
  
  // Channel frequency
  const channels = {};
  for (const video of videos) {
    const channel = video.data.channel || 'Unknown';
    channels[channel] = (channels[channel] || 0) + 1;
  }
  
  const topChannels = Object.entries(channels)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([channel, count]) => ({ channel, videos: count }));

  // Content type breakdown
  const contentTypes = {};
  for (const dp of dataPoints) {
    const type = dp.type || 'unknown';
    contentTypes[type] = (contentTypes[type] || 0) + 1;
  }

  // Common title words
  const titleWords = {};
  for (const video of videos) {
    const words = (video.data.title || '').toLowerCase().split(/\W+/);
    for (const word of words) {
      if (word.length > 3) {
        titleWords[word] = (titleWords[word] || 0) + 1;
      }
    }
  }
  
  const commonWords = Object.entries(titleWords)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word, count]) => ({ word, count }));

  return {
    total_videos_found: videos.length,
    view_statistics: {
      total_views: viewCounts.reduce((a, b) => a + b, 0),
      average_views: viewCounts.length > 0 ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0,
      max_views: viewCounts.length > 0 ? Math.max(...viewCounts) : 0,
      median_views: viewCounts.length > 0 ? viewCounts.sort((a, b) => a - b)[Math.floor(viewCounts.length / 2)] : 0
    },
    top_channels: topChannels,
    content_type_breakdown: contentTypes,
    common_title_words: commonWords,
    collection_timestamp: new Date().toISOString()
  };
}

function extractKeywords(title, description, genre) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'game', 'player', 'players', 'play']);
  
  const text = `${title} ${description} ${genre}`.toLowerCase();
  const words = text.split(/\W+/).filter(w => w.length > 3 && !stopWords.has(w));
  
  return [...new Set(words)].slice(0, 10);
}

export default { collectYouTubeData };
