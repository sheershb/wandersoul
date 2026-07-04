import React, { useState, useEffect } from 'react';
import { BookOpen, Calendar, HelpCircle, RefreshCw, Volume2 } from 'lucide-react';

export default function Storyteller({ destination, initialPlace }) {
  const [place, setPlace] = useState(initialPlace || 'Grand Historic Temple');
  const [theme, setTheme] = useState('historical');
  const [story, setStory] = useState('');
  const [loading, setLoading] = useState(false);

  const narrationThemes = [
    { id: 'historical', label: 'Historical Epochs', emoji: '🏺', desc: 'Dynasties & timelines' },
    { id: 'mythological', label: 'Myths & Legends', emoji: '🧚', desc: 'Folklore & spirits' },
    { id: 'culinary', label: 'Culinary Traditions', emoji: '🍽️', desc: 'Flavors & rituals' },
    { id: 'artistic', label: 'Art & Architecture', emoji: '🎨', desc: 'Crafts & design' }
  ];

  // Fetch story when place or theme changes
  useEffect(() => {
    if (destination && place) {
      fetchStory();
    }
  }, [destination, place, theme]);

  // Sync initialPlace prop updates
  useEffect(() => {
    if (initialPlace) {
      setPlace(initialPlace);
    }
  }, [initialPlace]);

  const fetchStory = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination,
          place,
          theme
        })
      });
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setStory(data.story || 'No story generated.');
    } catch (error) {
      console.error('Failed to load story:', error);
      setStory('Failed to generate the story. Please verify your server connection.');
    } finally {
      setLoading(false);
    }
  };

  // Convert markdown bullet/heading syntax to simple HTML
  const renderStoryContent = (rawText) => {
    if (!rawText) return '';
    return rawText.split('\n').map((line, idx) => {
      let trimmed = line.trim();
      if (trimmed.startsWith('### ')) {
        return <h4 key={idx} className="story-heading-h3">{trimmed.substring(4)}</h4>;
      }
      if (trimmed.startsWith('## ')) {
        return <h3 key={idx} className="story-heading-h2">{trimmed.substring(3)}</h3>;
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return <li key={idx} className="story-bullet" dangerouslySetInnerHTML={{ __html: trimmed.substring(2).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />;
      }
      if (trimmed.startsWith('> ')) {
        return <blockquote key={idx} className="story-quote">{trimmed.substring(2)}</blockquote>;
      }
      if (trimmed === '') {
        return <div key={idx} className="story-paragraph-spacing" />;
      }
      
      // Basic inline bold formatter
      const formattedLine = trimmed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      return <p key={idx} className="story-p" dangerouslySetInnerHTML={{ __html: formattedLine }} />;
    });
  };

  const getThemePhoto = (placeName, storyTheme) => {
    const themeLower = (storyTheme || '').toLowerCase();
    const nameLower = (placeName || '').toLowerCase();
    
    // 1. Culinary
    if (themeLower === 'culinary' || nameLower.includes('food') || nameLower.includes('market') || nameLower.includes('souk')) {
      return 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&q=80&w=800';
    }
    // 2. Mythology / Sacred
    if (themeLower === 'mythological' || nameLower.includes('temple') || nameLower.includes('shrine') || nameLower.includes('sacred')) {
      return 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&q=80&w=800';
    }
    // 3. Artistic / Crafts / Architecture
    if (themeLower === 'artistic' || nameLower.includes('art') || nameLower.includes('craft') || nameLower.includes('gallery')) {
      return 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&q=80&w=800';
    }
    // 4. Historical / Palaces / Forts
    return 'https://images.unsplash.com/photo-1585128792020-803d29415281?auto=format&fit=crop&q=80&w=800';
  };

  return (
    <div className="storyteller-page fade-in container">
      {/* Editorial Header */}
      <header className="story-editorial-header">
        <div className="badge-editorial">📖 IMMERSIVE NARRATIVE</div>
        <h2>The Tales of {place}</h2>
        <p className="story-location-sub">Located in {destination}</p>
      </header>

      <div className="storyteller-layout">
        {/* NARRATION THEME TOGGLES */}
        <section className="narration-selector-column">
          <h3>Choose Narration Mode</h3>
          <p className="selector-tip">Select a theme below to shift the AI perspective and unveil different dimensions of this heritage site.</p>
          
          <div className="theme-options-grid">
            {narrationThemes.map((mode) => (
              <button
                key={mode.id}
                className={`theme-mode-card ${theme === mode.id ? 'active' : ''}`}
                onClick={() => setTheme(mode.id)}
                disabled={loading}
              >
                <span className="theme-emoji">{mode.emoji}</span>
                <div className="theme-meta">
                  <span className="theme-label">{mode.label}</span>
                  <span className="theme-desc">{mode.desc}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* NARRATIVE READING COMPONENT */}
        <main className="story-reading-panel card">
          {loading ? (
            <div className="story-loading">
              <RefreshCw className="animate-spin" size={32} />
              <p>Choreographing history and narrative elements...</p>
              <div className="shimmer-block">
                <div className="shimmer line"></div>
                <div className="shimmer line"></div>
                <div className="shimmer line"></div>
              </div>
            </div>
          ) : (
            <article className="story-article">
              <div className="story-hero-image-wrapper">
                <img 
                  src={getThemePhoto(place, theme)} 
                  alt={place} 
                  className="story-hero-image"
                  loading="lazy"
                />
              </div>
              <div className="article-meta">
                <span>Theme: <strong>{theme.toUpperCase()}</strong></span>
                <span>Source: <strong>WanderSoul Editorial</strong></span>
              </div>
              <div className="story-content-body">
                {renderStoryContent(story)}
              </div>
            </article>
          )}
        </main>
      </div>

      <style>{`
        .storyteller-page {
          padding-top: 40px;
          padding-bottom: 96px;
        }
        .story-editorial-header {
          text-align: center;
          margin-bottom: 48px;
        }
        .badge-editorial {
          display: inline-block;
          font-family: var(--font-display);
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--accent-primary);
          border: 1px solid rgba(232, 168, 56, 0.3);
          background-color: rgba(232, 168, 56, 0.05);
          padding: 4px 12px;
          border-radius: 4px;
          margin-bottom: 16px;
          letter-spacing: 0.05em;
        }
        .story-editorial-header h2 {
          font-size: 2.5rem;
          font-weight: 800;
          margin-bottom: 8px;
        }
        .story-location-sub {
          font-size: 1.1rem;
          color: var(--text-secondary);
        }
        .storyteller-layout {
          display: grid;
          grid-template-columns: 320px 1fr;
          gap: 40px;
          align-items: start;
        }
        @media (max-width: 900px) {
          .storyteller-layout {
            grid-template-columns: 1fr;
          }
        }
        .narration-selector-column {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .narration-selector-column h3 {
          font-size: 1.25rem;
        }
        .selector-tip {
          font-size: 0.85rem;
          color: var(--text-secondary);
          line-height: 1.5;
        }
        .theme-options-grid {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .theme-mode-card {
          display: flex;
          align-items: center;
          gap: 16px;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-lg);
          padding: 16px;
          cursor: pointer;
          text-align: left;
          transition: all var(--duration-fast) var(--ease-out);
        }
        .theme-mode-card:hover {
          border-color: var(--accent-primary);
          background-color: var(--surface-tertiary);
          transform: translateX(4px);
        }
        .theme-mode-card.active {
          background-color: var(--surface-tertiary);
          border-color: var(--accent-primary);
          box-shadow: 0 4px 12px rgba(232, 168, 56, 0.1);
        }
        .theme-emoji {
          font-size: 1.75rem;
          padding: 8px;
          background-color: var(--surface-primary);
          border-radius: var(--radius-md);
        }
        .theme-meta {
          display: flex;
          flex-direction: column;
        }
        .theme-label {
          font-family: var(--font-display);
          font-weight: 600;
          color: var(--text-primary);
          font-size: 0.95rem;
        }
        .theme-desc {
          font-size: 0.75rem;
          color: var(--text-secondary);
        }
        .story-reading-panel {
          min-height: 480px;
          padding: 48px;
          background-color: var(--surface-secondary);
        }
        @media (max-width: 600px) {
          .story-reading-panel {
            padding: 24px;
          }
        }
        .story-hero-image-wrapper {
          width: 100%;
          height: 280px;
          border-radius: var(--radius-md);
          overflow: hidden;
          margin-bottom: 24px;
          border: 1px solid var(--border-color);
        }
        .story-hero-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .article-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: var(--text-secondary);
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 16px;
          margin-bottom: 32px;
          letter-spacing: 0.03em;
        }
        .article-meta strong {
          color: var(--accent-primary);
        }
        .story-content-body {
          font-family: 'Inter', Georgia, serif;
          font-size: 1.05rem;
          line-height: 1.8;
          color: var(--text-primary); /* Softer text tone for reading */
        }
        .story-heading-h2 {
          font-size: 1.75rem;
          margin: 32px 0 16px;
          color: var(--text-primary);
        }
        .story-heading-h3 {
          font-size: 1.35rem;
          margin: 24px 0 12px;
          color: var(--text-primary);
        }
        .story-p {
          margin-bottom: 20px;
        }
        .story-bullet {
          margin-bottom: 10px;
          margin-left: 20px;
          list-style-type: circle;
        }
        .story-quote {
          border-left: 4px solid var(--accent-primary);
          padding-left: 20px;
          margin: 24px 0;
          font-style: italic;
          color: var(--text-secondary);
        }
        .story-paragraph-spacing {
          height: 12px;
        }
        .story-loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 300px;
          gap: 16px;
          color: var(--text-secondary);
          font-size: 0.95rem;
        }
        .animate-spin {
          animation: spin 1s linear infinite;
          color: var(--accent-primary);
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .shimmer-block {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-top: 24px;
        }
        .shimmer-block .shimmer {
          height: 14px;
        }
        .shimmer-block .shimmer:nth-child(2) {
          width: 85%;
        }
        .shimmer-block .shimmer:nth-child(3) {
          width: 60%;
        }
      `}</style>
    </div>
  );
}
