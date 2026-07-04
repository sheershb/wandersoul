import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, Tag, RefreshCw, Star } from 'lucide-react';

export default function Events({ destination }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (destination) {
      fetchEvents();
    }
  }, [destination]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination })
      });
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setEvents(data.events || []);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['all', ...new Set(events.map(ev => {
    const cat = ev.category?.trim().toLowerCase();
    return cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : '';
  }).filter(Boolean))];

  const filteredEvents = categoryFilter === 'all'
    ? events
    : events.filter(ev => ev.category?.trim().toLowerCase() === categoryFilter.toLowerCase());

  return (
    <div className="events-page fade-in container">
      <header className="page-header">
        <div>
          <h2>Festivals & Traditions in {destination}</h2>
          <p className="page-sub">Chronological timeline of upcoming celebrations, cultural showcases, and seasonal events.</p>
        </div>

        {/* Category Quick Selector */}
        {events.length > 0 && (
          <div className="filter-chips">
            {categories.map((cat, idx) => (
              <button
                key={idx}
                className={`chip-btn ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === 'all' ? 'All Events' : cat}
              </button>
            ))}
          </div>
        )}
      </header>

      {loading ? (
        <div className="loading-state">
          <RefreshCw className="animate-spin" size={32} />
          <p>Fetching festival calendars and local announcements...</p>
        </div>
      ) : (
        <div className="timeline-container">
          {filteredEvents.length > 0 ? (
            <div className="vertical-timeline">
              {filteredEvents.map((ev, idx) => (
                <div key={idx} className="timeline-item slide-up">
                  {/* Timeline marker */}
                  <div className="timeline-marker">
                    <div className="marker-dot"></div>
                    <div className="marker-line"></div>
                  </div>

                  {/* Timeline content */}
                  <div className="timeline-card card">
                    <div className="event-meta-top">
                      <div className="event-date">
                        <Calendar size={14} className="date-icon" />
                        <span>{ev.date}</span>
                      </div>
                      
                      {ev.category && (
                        <div className="event-cat">
                          <Tag size={12} />
                          <span>{ev.category}</span>
                        </div>
                      )}
                    </div>

                    <h3 className="event-title">{ev.name}</h3>
                    <p className="event-desc">{ev.description}</p>

                    {ev.location && (
                      <div className="event-location">
                        <MapPin size={14} className="loc-icon" />
                        <span>{ev.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Calendar size={48} className="empty-icon" />
              <h4>No events found</h4>
              <p>Check back later or try selecting another category.</p>
            </div>
          )}
        </div>
      )}

      <style>{`
        .events-page {
          padding-top: 40px;
          padding-bottom: 96px;
        }
        .page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 24px;
          margin-bottom: 48px;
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
        .filter-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        @media (max-width: 768px) {
          .page-header {
            flex-direction: column;
            align-items: flex-start;
          }
          .filter-chips {
            width: 100%;
          }
        }
        .timeline-container {
          max-width: 800px;
          margin: 0 auto;
          position: relative;
        }
        .vertical-timeline {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 32px;
        }
        .timeline-item {
          display: grid;
          grid-template-columns: 40px 1fr;
          position: relative;
        }
        .timeline-marker {
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
        }
        .marker-dot {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background-color: var(--surface-primary);
          border: 3px solid var(--accent-primary);
          box-shadow: 0 0 8px var(--accent-primary);
          z-index: 2;
          margin-top: 24px;
        }
        .marker-line {
          position: absolute;
          top: 32px;
          bottom: -44px;
          width: 2px;
          background-color: var(--border-color);
          z-index: 1;
        }
        .timeline-item:last-child .marker-line {
          display: none;
        }
        .timeline-card {
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          text-align: left;
        }
        .event-meta-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.8rem;
          color: var(--text-secondary);
        }
        .event-date {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--accent-primary);
          font-weight: 600;
        }
        .date-icon {
          color: var(--accent-primary);
        }
        .event-cat {
          display: flex;
          align-items: center;
          gap: 6px;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          padding: 3px 8px;
          border-radius: 12px;
          text-transform: capitalize;
        }
        .event-title {
          font-size: 1.35rem;
          font-weight: 700;
        }
        .event-desc {
          font-size: 0.95rem;
          color: var(--text-secondary);
          line-height: 1.6;
        }
        .event-location {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.8rem;
          color: var(--text-secondary);
          margin-top: 4px;
        }
        .loc-icon {
          color: var(--accent-secondary);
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
