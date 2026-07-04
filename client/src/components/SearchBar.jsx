import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';

const SUGGESTED_DESTINATIONS = [
  { name: 'Kyoto', description: 'Temples & Gardens', tags: ['temples', 'gardens'] },
  { name: 'Jaipur', description: 'Palaces & Forts', tags: ['palaces', 'crafts'] },
  { name: 'Marrakech', description: 'Souks & Riads', tags: ['markets', 'riads'] },
  { name: 'Oaxaca', description: 'Food & Art', tags: ['food', 'indigenous'] },
  { name: 'Cusco', description: 'Inca Ruins & Textiles', tags: ['ruins', 'hiking'] }
];

export default function SearchBar({ onSearch, isLoading }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);

    if (val.trim().length > 0) {
      const filtered = SUGGESTED_DESTINATIONS.filter(d => 
        d.name.toLowerCase().includes(val.toLowerCase())
      );
      setSuggestions(filtered);
      setShowDropdown(true);
    } else {
      setSuggestions([]);
      setShowDropdown(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (query.trim() && !isLoading) {
      onSearch(query.trim());
      setShowDropdown(false);
    }
  };

  const handleSuggestionClick = (destName) => {
    setQuery(destName);
    onSearch(destName);
    setShowDropdown(false);
  };

  return (
    <div className="search-bar-wrapper">
      <form onSubmit={handleFormSubmit} className="search-form">
        <div className="input-container">
          <Search className="search-icon" size={20} />
          <input
            type="text"
            className="search-input"
            placeholder="Where do you want to experience? (e.g., Kyoto, Jaipur, Marrakech...)"
            value={query}
            onChange={handleInputChange}
            onFocus={() => query.trim().length > 0 && setShowDropdown(true)}
            disabled={isLoading}
            aria-label="Search destination"
          />
          <button 
            type="submit" 
            className="btn btn-primary search-submit-btn" 
            disabled={isLoading || !query.trim()}
          >
            {isLoading ? 'Exploring...' : 'Explore'}
          </button>
        </div>

        {/* Local Autocomplete Dropdown */}
        {showDropdown && suggestions.length > 0 && (
          <div className="autocomplete-dropdown" ref={dropdownRef} role="listbox">
            {suggestions.map((dest) => (
              <div
                key={dest.name}
                className="suggestion-item"
                onClick={() => handleSuggestionClick(dest.name)}
                role="option"
                aria-selected={query === dest.name}
              >
                <MapPin className="pin-icon" size={16} />
                <div className="suggestion-details">
                  <span className="dest-name">{dest.name}</span>
                  <span className="dest-desc">{dest.description}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Suggested Destination Quick-Chips */}
      <div className="suggestion-chips-container">
        <span className="chips-title">Popular cultural hubs:</span>
        <div className="chips-list">
          {SUGGESTED_DESTINATIONS.map((dest) => (
            <button
              key={dest.name}
              className="chip-btn"
              onClick={() => handleSuggestionClick(dest.name)}
              disabled={isLoading}
            >
              {dest.name}
            </button>
          ))}
        </div>
      </div>

      <style>{`
        .search-bar-wrapper {
          width: 100%;
          max-width: 680px;
          margin: 0 auto;
        }
        .search-form {
          position: relative;
          width: 100%;
        }
        .input-container {
          display: flex;
          align-items: center;
          background-color: var(--surface-secondary);
          border: 2px solid var(--border-color);
          border-radius: var(--radius-lg);
          padding: 8px 8px 8px 18px;
          box-shadow: var(--shadow-elevated);
          transition: all var(--duration-fast) var(--ease-out);
        }
        .input-container:focus-within {
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 4px rgba(232, 168, 56, 0.15);
        }
        .search-icon {
          color: var(--text-secondary);
          margin-right: 12px;
          flex-shrink: 0;
        }
        .search-input {
          flex: 1;
          background: transparent;
          border: none;
          color: var(--text-primary);
          font-family: var(--font-body);
          font-size: 1.05rem;
          padding: 8px 0;
          outline: none;
        }
        .search-input::placeholder {
          color: var(--text-secondary);
        }
        .search-submit-btn {
          font-size: 0.95rem;
          padding: 10px 24px;
        }
        .autocomplete-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          left: 0;
          width: 100%;
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-elevated);
          z-index: 10;
          overflow: hidden;
          animation: slideUp var(--duration-fast) var(--ease-out);
        }
        .suggestion-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          cursor: pointer;
          transition: background var(--duration-fast) var(--ease-out);
        }
        .suggestion-item:hover {
          background-color: var(--surface-hover);
        }
        .pin-icon {
          color: var(--accent-primary);
          flex-shrink: 0;
        }
        .suggestion-details {
          display: flex;
          flex-direction: column;
        }
        .dest-name {
          font-family: var(--font-display);
          font-weight: 600;
          color: var(--text-primary);
          font-size: 0.95rem;
        }
        .dest-desc {
          font-size: 0.8rem;
          color: var(--text-secondary);
        }
        .suggestion-chips-container {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 16px;
          justify-content: center;
        }
        .chips-title {
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
        .chips-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .chip-btn {
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          color: var(--text-primary);
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          transition: all var(--duration-fast) var(--ease-out);
        }
        .chip-btn:hover {
          background-color: var(--surface-hover);
          border-color: var(--accent-primary);
          color: var(--accent-primary);
        }
      `}</style>
    </div>
  );
}
