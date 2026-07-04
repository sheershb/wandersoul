import React, { useState, useEffect } from 'react';
import { MessageSquare, Star, ArrowUpRight, Share2, Compass, RefreshCw } from 'lucide-react';

export default function Experiences({ destination }) {
  const [experiences, setExperiences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [platformFilter, setPlatformFilter] = useState('all'); // 'all', 'reddit', 'airbnb'
  const [sortOption, setSortOption] = useState('rating'); // 'rating', 'title'

  useEffect(() => {
    if (destination) {
      fetchExperiences();
    }
  }, [destination]);

  const fetchExperiences = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/experiences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination })
      });
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setExperiences(data.experiences || []);
    } catch (err) {
      console.error('Failed to load experiences:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSafeUrl = (urlStr) => {
    if (!urlStr) return 'https://google.com';
    let cleanUrl = urlStr.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      if (cleanUrl.startsWith('//')) {
        cleanUrl = 'https:' + cleanUrl;
      } else if (cleanUrl.startsWith('www.')) {
        cleanUrl = 'https://' + cleanUrl;
      } else if (cleanUrl.startsWith('reddit.com') || cleanUrl.startsWith('airbnb.com')) {
        cleanUrl = 'https://' + cleanUrl;
      } else if (cleanUrl.startsWith('r/')) {
        cleanUrl = 'https://reddit.com/' + cleanUrl;
      } else {
        cleanUrl = 'https://' + cleanUrl;
      }
    }
    return cleanUrl;
  };


  const getFilteredAndSorted = () => {
    let result = [...experiences];
    
    // Platform Filter
    if (platformFilter !== 'all') {
      result = result.filter(exp => exp.platform?.toLowerCase() === platformFilter);
    }

    // Sort options
    if (sortOption === 'rating') {
      result.sort((a, b) => b.rating - a.rating);
    } else if (sortOption === 'title') {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    return result;
  };

  const displayedExperiences = getFilteredAndSorted();

  return (
    <div className="experiences-page fade-in container">
      <header className="page-header">
        <div>
          <h2>Traveler Voices in {destination}</h2>
          <p className="page-sub">Authentic insights synthesized from Reddit communities and Airbnb experiences via Gemini.</p>
        </div>
        
        {/* Controls */}
        <div className="feed-controls">
          <div className="control-group">
            <label htmlFor="platform-filter">Source:</label>
            <select 
              id="platform-filter"
              value={platformFilter} 
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="select-input"
            >
              <option value="all">All Sources</option>
              <option value="reddit">Reddit Threads</option>
              <option value="airbnb">Airbnb Experiences</option>
            </select>
          </div>

          <div className="control-group">
            <label htmlFor="sort-options">Sort by:</label>
            <select 
              id="sort-options"
              value={sortOption} 
              onChange={(e) => setSortOption(e.target.value)}
              className="select-input"
            >
              <option value="rating">Highest Rated</option>
              <option value="title">Alphabetical</option>
            </select>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="loading-state">
          <RefreshCw className="animate-spin" size={32} />
          <p>Scouring Reddit forums and Airbnb listings for authentic recommendations...</p>
        </div>
      ) : (
        <div className="experiences-feed-layout">
          {displayedExperiences.length > 0 ? (
            <div className="experiences-grid">
              {displayedExperiences.map((exp, idx) => {
                const isReddit = exp.platform?.toLowerCase() === 'reddit';
                return (
                  <article key={idx} className={`experience-card card ${isReddit ? 'reddit-border' : 'airbnb-border'}`}>
                    <div className="exp-card-header">
                      <div className="platform-tag-wrapper">
                        <span className={`platform-badge ${isReddit ? 'reddit' : 'airbnb'}`}>
                          {exp.platform}
                        </span>
                      </div>
                      
                      <div className="exp-rating" aria-label={`Rating: ${exp.rating} stars`}>
                        <Star size={14} className="star-icon" />
                        <span>{exp.rating?.toFixed(1) || '4.8'}</span>
                      </div>
                    </div>

                    <div className="exp-card-body">
                      <h3>{exp.title}</h3>
                      <p className="exp-description">{exp.description}</p>
                      
                      {exp.quote && (
                        <blockquote className="exp-quote">
                          "{exp.quote}"
                        </blockquote>
                      )}
                    </div>

                    <div className="exp-card-footer">
                      <a 
                        href={getSafeUrl(exp.url)} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="btn btn-secondary link-source-btn"
                      >
                        Source Forum
                        <ArrowUpRight size={14} />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <MessageSquare size={48} className="empty-icon" />
              <h4>No experiences found</h4>
              <p>Try matching with another filter or search configuration.</p>
            </div>
          )}
        </div>
      )}

      <style>{`
        .experiences-page {
          padding-top: 40px;
          padding-bottom: 96px;
        }
        .page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 24px;
          margin-bottom: 32px;
          gap: 24px;
        }
        .page-header h2 {
          font-size: 2rem;
          font-weight: 700;
        }
        .page-sub {
          color: var(--text-secondary);
          margin-top: 4px;
          font-size: 0.95rem;
        }
        .feed-controls {
          display: flex;
          gap: 16px;
        }
        @media (max-width: 768px) {
          .page-header {
            flex-direction: column;
            align-items: flex-start;
          }
          .feed-controls {
            width: 100%;
          }
        }
        .control-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .control-group label {
          font-size: 0.85rem;
          color: var(--text-secondary);
          font-weight: 500;
        }
        .select-input {
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          color: var(--text-primary);
          padding: 8px 12px;
          border-radius: var(--radius-md);
          font-family: var(--font-body);
          font-size: 0.85rem;
          outline: none;
          cursor: pointer;
        }
        .select-input:focus {
          border-color: var(--accent-primary);
        }
        .experiences-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 24px;
        }
        .experience-card {
          display: flex;
          flex-direction: column;
          height: 100%;
          padding: 24px;
          transition: all var(--duration-normal);
        }
        .experience-card.reddit-border:hover {
          border-color: #FF4500;
        }
        .experience-card.airbnb-border:hover {
          border-color: #FF5A5F;
        }
        .exp-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }
        .platform-badge {
          font-size: 0.75rem;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 12px;
          letter-spacing: 0.02em;
        }
        .platform-badge.reddit {
          background-color: rgba(255, 69, 0, 0.1);
          color: #FF4500;
          border: 1px solid rgba(255, 69, 0, 0.3);
        }
        .platform-badge.airbnb {
          background-color: rgba(255, 90, 95, 0.1);
          color: #FF5A5F;
          border: 1px solid rgba(255, 90, 95, 0.3);
        }
        .exp-rating {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-primary);
        }
        .star-icon {
          fill: var(--accent-primary);
          color: var(--accent-primary);
        }
        .exp-card-body {
          flex-grow: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 20px;
        }
        .exp-card-body h3 {
          font-size: 1.15rem;
          font-weight: 600;
        }
        .exp-description {
          font-size: 0.9rem;
          color: var(--text-secondary);
          line-height: 1.5;
        }
        .exp-quote {
          border-left: 3px solid var(--border-color);
          padding-left: 12px;
          font-style: italic;
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin-top: 8px;
        }
        .exp-card-footer {
          border-top: 1px solid var(--border-color);
          padding-top: 16px;
        }
        .link-source-btn {
          width: 100%;
          font-size: 0.8rem;
          gap: 6px;
          padding: 8px;
        }
        .loading-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 300px;
          gap: 16px;
          color: var(--text-secondary);
        }
        .animate-spin {
          animation: spin 1s linear infinite;
          color: var(--accent-primary);
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
