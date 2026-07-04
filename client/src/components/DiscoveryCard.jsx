import React from 'react';
import { MapPin, BookOpen, Star, Compass } from 'lucide-react';

export default function DiscoveryCard({ 
  item, 
  onSelectStory, 
  onFocusMap, 
  type = 'attraction' 
}) {
  const { name, type: itemType, description, highlight, recommendedTime, rating, ratingCount, howToExperience, imageUrl } = item;

  // Set visual theme based on whether it is a top attraction or hidden gem
  const isHiddenGem = type === 'gem';

  // Fallback image queries based on keywords in name or type
  const getCategoryPhoto = (itemName, itemType = '') => {
    const nameLower = (itemName || '').toLowerCase();
    const typeLower = (itemType || '').toLowerCase();
    
    // 1. Food, Markets & Bazaars
    if (nameLower.includes('food') || nameLower.includes('culinary') || nameLower.includes('dining') || nameLower.includes('market') || nameLower.includes('souk') || nameLower.includes('bazaar') || nameLower.includes('spice') || typeLower.includes('food') || typeLower.includes('market')) {
      return 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&q=80&w=600'; 
    }
    // 2. Sacred Spaces / Temples / Shrines
    if (nameLower.includes('temple') || nameLower.includes('shrine') || nameLower.includes('sacred') || nameLower.includes('mosque') || nameLower.includes('church') || nameLower.includes('worship') || typeLower.includes('sacred') || typeLower.includes('temple')) {
      return 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&q=80&w=600'; 
    }
    // 3. Art, Crafts & Museums
    if (nameLower.includes('museum') || nameLower.includes('art') || nameLower.includes('gallery') || nameLower.includes('craft') || nameLower.includes('atelier') || typeLower.includes('museum') || typeLower.includes('art')) {
      return 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&q=80&w=600'; 
    }
    // 4. Palaces, Castles & Forts
    if (nameLower.includes('palace') || nameLower.includes('fort') || nameLower.includes('castle') || nameLower.includes('heritage') || nameLower.includes('historic') || typeLower.includes('heritage')) {
      return 'https://images.unsplash.com/photo-1585128792020-803d29415281?auto=format&fit=crop&q=80&w=600'; 
    }
    // Default general travel landscape
    return 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80&w=600'; 
  };

  return (
    <article className={`discovery-card slide-up ${isHiddenGem ? 'gem-theme' : ''}`}>
      <div className="card-image-wrapper">
        <img 
          src={imageUrl || getCategoryPhoto(name, itemType)} 
          alt={name} 
          className="card-image"
          loading="lazy"
        />
        <div className="card-badge">
          {isHiddenGem ? '💎 Hidden Gem' : `🏛️ ${itemType || 'Attraction'}`}
        </div>
      </div>

      <div className="card-body">
        <h3 className="card-title">{name}</h3>
        
        {rating && (
          <div className="card-rating" aria-label={`Rating: ${rating} out of 5 stars from ${ratingCount} reviews`}>
            <div className="stars">
              {[...Array(5)].map((_, i) => (
                <Star 
                  key={i} 
                  size={14} 
                  className={i < Math.floor(rating) ? 'star-filled' : 'star-empty'} 
                />
              ))}
            </div>
            <span className="rating-text">{rating.toFixed(1)} ({ratingCount})</span>
          </div>
        )}

        <p className="card-desc">{description}</p>
        
        {highlight && (
          <div className="card-meta">
            <strong>Key Highlight:</strong> {highlight}
          </div>
        )}

        {howToExperience && (
          <div className="card-meta gem-tip">
            <strong>Local Tip:</strong> {howToExperience}
          </div>
        )}

        {recommendedTime && (
          <div className="card-time">
            <span>🕒 Recommended Time:</span> {recommendedTime}
          </div>
        )}
      </div>

      <div className="card-actions">
        <button 
          className="btn btn-secondary btn-card-action"
          onClick={() => onSelectStory(name)}
          aria-label={`Read story about ${name}`}
        >
          <BookOpen size={16} />
          Read Story
        </button>
        
        {onFocusMap && (
          <button 
            className="btn btn-secondary btn-card-action"
            onClick={() => onFocusMap(name)}
            aria-label={`Locate ${name} on map`}
          >
            <MapPin size={16} />
            Locate
          </button>
        )}
      </div>

      <style>{`
        .discovery-card {
          background: var(--gradient-card);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-lg);
          overflow: hidden;
          box-shadow: var(--shadow-card);
          display: flex;
          flex-direction: column;
          height: 100%;
          transition: all var(--duration-normal) var(--ease-out);
        }
        .discovery-card:hover {
          transform: translateY(-6px);
          box-shadow: var(--shadow-elevated);
          border-color: var(--accent-primary);
        }
        .discovery-card.gem-theme:hover {
          border-color: var(--accent-secondary);
        }
        .card-image-wrapper {
          position: relative;
          height: 200px;
          overflow: hidden;
        }
        .card-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform var(--duration-slow) var(--ease-out);
        }
        .discovery-card:hover .card-image {
          transform: scale(1.05);
        }
        .card-badge {
          position: absolute;
          top: 16px;
          left: 16px;
          background-color: var(--surface-primary);
          color: var(--text-primary);
          border: 1px solid var(--border-color);
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.02em;
        }
        .gem-theme .card-badge {
          border-color: var(--accent-secondary);
          color: var(--accent-secondary);
        }
        .card-body {
          padding: 20px;
          flex-grow: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .card-title {
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--text-primary);
        }
        .card-rating {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .stars {
          display: flex;
          gap: 2px;
        }
        .star-filled {
          fill: var(--accent-primary);
          color: var(--accent-primary);
        }
        .star-empty {
          color: var(--text-secondary);
        }
        .rating-text {
          font-size: 0.8rem;
          color: var(--text-secondary);
          font-weight: 500;
        }
        .card-desc {
          font-size: 0.9rem;
          color: var(--text-secondary);
          line-height: 1.5;
        }
        .card-meta {
          font-size: 0.85rem;
          background-color: var(--surface-tertiary);
          padding: 10px;
          border-radius: var(--radius-sm);
          border-left: 3px solid var(--accent-primary);
          color: var(--text-primary);
        }
        .gem-theme .card-meta {
          border-left-color: var(--accent-secondary);
        }
        .gem-tip {
          background-color: #FDF2F0;
        }
        .card-time {
          font-size: 0.8rem;
          color: var(--text-secondary);
          margin-top: auto;
        }
        .card-time span {
          font-weight: 600;
          color: var(--text-primary);
        }
        .card-actions {
          display: flex;
          gap: 10px;
          padding: 16px 20px 20px;
          border-top: 1px solid var(--border-color);
          background-color: var(--surface-secondary);
        }
        .btn-card-action {
          flex: 1;
          font-size: 0.85rem;
          padding: 8px 12px;
          border-radius: var(--radius-sm);
        }
      `}</style>
    </article>
  );
}
