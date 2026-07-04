import React, { useState, useEffect } from 'react';
import DiscoveryCard from '../components/DiscoveryCard';
import { Filter, MapPin, Sparkles, Search, Compass } from 'lucide-react';

const isFoodPlace = (item) => {
  const types = item.types || [];
  const primaryType = item.primaryType || '';
  const itemType = (item.type || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  const desc = (item.description || item.highlight || '').toLowerCase();
  
  const foodKeywords = ['restaurant', 'cafe', 'food', 'market', 'bazaar', 'tea', 'dining', 'culinary', 'spice', 'bakery', 'sweet'];
  
  if (types.some(t => foodKeywords.includes(t.toLowerCase())) || foodKeywords.includes(primaryType.toLowerCase())) {
    return true;
  }
  if (foodKeywords.some(kw => itemType.includes(kw) || name.includes(kw) || desc.includes(kw))) {
    return true;
  }
  return false;
};

const isSacredPlace = (item) => {
  const types = item.types || [];
  const primaryType = item.primaryType || '';
  const itemType = (item.type || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  const desc = (item.description || item.highlight || '').toLowerCase();
  
  const sacredKeywords = ['worship', 'temple', 'church', 'mosque', 'synagogue', 'shrine', 'sacred', 'cathedral', 'monastery', 'abbey', 'pagoda', 'spiritual', 'zen', 'pilgrim'];
  
  if (types.some(t => sacredKeywords.some(kw => t.toLowerCase().includes(kw))) || sacredKeywords.some(kw => primaryType.toLowerCase().includes(kw))) {
    return true;
  }
  if (sacredKeywords.some(kw => itemType.includes(kw) || name.includes(kw) || desc.includes(kw))) {
    return true;
  }
  return false;
};

export default function Explorer({ 
  destination, 
  coordinates, 
  attractions, 
  hiddenGems, 
  realPlaces, 
  citations, 
  source,
  onSelectStory,
  onTriggerSearch,
  isLoading,
  googleMapsApiKey
}) {
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'attractions', 'gems', 'places'
  const [searchMode, setSearchMode] = useState('ai'); // 'ai' (grounded) or 'web' (custom search)
  const [selectedPlaceName, setSelectedPlaceName] = useState(null);
  const [mapZoomed, setMapZoomed] = useState(false);
  const [webResults, setWebResults] = useState([]);
  const [isWebLoading, setIsWebLoading] = useState(false);
  const [webQuery, setWebQuery] = useState('');
  
  const [mapsLoaded, setMapsLoaded] = useState(false);
  const mapRef = React.useRef(null);
  const [mapInstance, setMapInstance] = useState(null);
  const [markers, setMarkers] = useState([]);

  // Dynamically load Google Maps script if API key is provided
  useEffect(() => {
    if (!googleMapsApiKey) return;

    if (window.google && window.google.maps) {
      setMapsLoaded(true);
      return;
    }

    const scriptId = 'google-maps-js-sdk';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => setMapsLoaded(true);
      script.onerror = () => console.error('[Explorer]: Failed to load Google Maps SDK');
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', () => setMapsLoaded(true));
    }
  }, [googleMapsApiKey]);

  // Initialize Real Google Map
  useEffect(() => {
    if (mapsLoaded && mapRef.current && coordinates) {
      const map = new window.google.maps.Map(mapRef.current, {
        center: { lat: coordinates.lat, lng: coordinates.lng },
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false,
        styles: [
          { elementType: "geometry", stylers: [{ color: "#FAF6F0" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#5F4D3C" }] },
          { elementType: "labels.text.stroke", stylers: [{ color: "#FAF6F0" }] },
          { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
          { featureType: "water", elementType: "geometry", stylers: [{ color: "#C6DBEF" }] }
        ]
      });
      setMapInstance(map);
    }
  }, [mapsLoaded, coordinates]);

  // Update Real Google Map Markers
  useEffect(() => {
    if (!mapInstance || !window.google) return;

    // Clear old markers
    markers.forEach(m => m.setMap(null));

    const newMarkers = [];
    const items = getFilteredItems();
    const baseLat = coordinates?.lat || 35.0116;
    const baseLng = coordinates?.lng || 135.7681;

    items.forEach((item, idx) => {
      // Distribute fallback markers in a circle/spiral instead of a straight line
      const angle = idx * (2 * Math.PI / 8) + (idx * 0.1);
      const radius = 0.008 + (idx * 0.001);
      const itemLat = item.location?.lat || baseLat + Math.sin(angle) * radius;
      const itemLng = item.location?.lng || baseLng + Math.cos(angle) * radius;

      // Customize Google Maps marker colors based on type
      let markerColor = '#E05A47'; // default coral/red for attractions
      if (item.type === 'gem') {
        markerColor = '#D97706'; // amber for hidden gems
      } else if (item.type === 'place') {
        markerColor = '#059669'; // emerald for real places
      }

      const marker = new window.google.maps.Marker({
        position: { lat: itemLat, lng: itemLng },
        map: mapInstance,
        title: item.name,
        icon: {
          path: window.google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
          scale: 6,
          fillColor: markerColor,
          fillOpacity: 0.95,
          strokeWeight: 1.5,
          strokeColor: "#FFFFFF"
        }
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `
          <div style="color: #2C2620; font-family: var(--font-body); padding: 4px; max-width: 200px;">
            <h4 style="margin: 0 0 4px 0; font-family: var(--font-display); font-size: 14px;">${item.name}</h4>
            <p style="margin: 0; font-size: 11px; color: #6B6158;">${item.description || 'Cultural attraction'}</p>
          </div>
        `
      });

      marker.addListener('click', () => {
        infoWindow.open(mapInstance, marker);
        setSelectedPlaceName(item.name);
        setMapZoomed(true);
      });

      newMarkers.push(marker);
    });

    setMarkers(newMarkers);
  }, [mapInstance, activeFilter, attractions, hiddenGems, realPlaces, coordinates]);

  // Center/Zoom marker on selectedPlaceName changes
  useEffect(() => {
    if (!mapInstance || !selectedPlaceName || !window.google) return;
    const items = getFilteredItems();
    const index = items.findIndex(item => item.name === selectedPlaceName);
    if (index !== -1) {
      const item = items[index];
      const baseLat = coordinates?.lat || 35.0116;
      const baseLng = coordinates?.lng || 135.7681;
      const angle = index * (2 * Math.PI / 8) + (index * 0.1);
      const radius = 0.008 + (index * 0.001);
      const itemLat = item.location?.lat || baseLat + Math.sin(angle) * radius;
      const itemLng = item.location?.lng || baseLng + Math.cos(angle) * radius;
      mapInstance.panTo({ lat: itemLat, lng: itemLng });
      mapInstance.setZoom(15);
    }
  }, [selectedPlaceName, coordinates]);


  // Fetch web search results if user toggles to Google Web Search
  useEffect(() => {
    if (searchMode === 'web' && destination) {
      fetchWebSearch();
    }
  }, [searchMode, destination]);

  const fetchWebSearch = async () => {
    setIsWebLoading(true);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(destination)}`);
      const data = await response.json();
      
      setWebResults(data.results || []);
    } catch (err) {
      console.error('Failed to load web results', err);
    } finally {
      setIsWebLoading(false);
    }
  };

  // Combine items for rendering based on filter
  const getFilteredItems = () => {
    const allAttractions = attractions.map(a => ({ 
      ...a, 
      type: 'attraction',
      location: a.location,
      imageUrl: a.imageUrl 
    }));
    
    const allGems = hiddenGems.map(g => ({ 
      ...g, 
      type: 'gem',
      location: g.location,
      imageUrl: g.imageUrl 
    }));
    
    const allPlaces = realPlaces.map(p => ({
      name: p.name,
      type: 'place',
      description: p.address,
      highlight: `Rating: ${p.rating} / 5 stars (${p.ratingCount} reviews)`,
      rating: p.rating,
      ratingCount: p.ratingCount,
      types: p.types,
      location: p.location,
      imageUrl: p.imageUrl
    }));

    if (activeFilter === 'attractions') {
      return allAttractions;
    }
    if (activeFilter === 'gems') {
      return allGems;
    }
    if (activeFilter === 'places') {
      return allPlaces;
    }

    const pool = [...allAttractions, ...allGems, ...allPlaces];

    if (activeFilter === 'food') {
      return pool.filter(isFoodPlace);
    }
    if (activeFilter === 'spiritual') {
      return pool.filter(isSacredPlace);
    }

    return pool;
  };

  const filteredItems = getFilteredItems();

  const handleFocusMap = (placeName) => {
    setSelectedPlaceName(placeName);
    setMapZoomed(true);
    // Smooth scroll to map on mobile
    if (window.innerWidth <= 768) {
      document.querySelector('.map-panel-wrapper')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="explorer-page fade-in container">
      {/* Search mode toggle & meta info */}
      <div className="explorer-header">
        <div>
          <h2>Explore {destination}</h2>
          <p className="source-info">
            Data sourced via: <strong>{source}</strong>
          </p>
        </div>

        {/* Search Mode Toggle */}
        <div className="search-mode-toggle-container">
          <button 
            className={`mode-btn ${searchMode === 'ai' ? 'active' : ''}`}
            onClick={() => setSearchMode('ai')}
          >
            <Sparkles size={16} />
            AI Search
          </button>
          <button 
            className={`mode-btn ${searchMode === 'web' ? 'active' : ''}`}
            onClick={() => setSearchMode('web')}
          >
            <Search size={16} />
            Google Web Search
          </button>
        </div>
      </div>

      <div className="explorer-content-layout">
        {/* LEFT COLUMN: Filters */}
        <aside className="explorer-filters-panel" aria-label="Filters">
          <div className="filter-header">
            <Filter size={18} />
            <h3>Filter Categories</h3>
          </div>
          
          <div className="filter-options">
            <button 
              className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              All recommendations
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'attractions' ? 'active' : ''}`}
              onClick={() => setActiveFilter('attractions')}
            >
              🏛️ Key Attractions
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'gems' ? 'active' : ''}`}
              onClick={() => setActiveFilter('gems')}
            >
              💎 Hidden Gems
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'places' ? 'active' : ''}`}
              onClick={() => setActiveFilter('places')}
            >
              📍 Nearby Places (New Places API)
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'food' ? 'active' : ''}`}
              onClick={() => setActiveFilter('food')}
            >
              🍜 Food & Culinary
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'spiritual' ? 'active' : ''}`}
              onClick={() => setActiveFilter('spiritual')}
            >
              ⛩️ Sacred & Spiritual
            </button>
          </div>

          <div className="culture-tips-card card">
            <h4>💡 Cultural Respect</h4>
            <ul>
              {filteredItems.length > 0 && (
                <>
                  <li>Always dress modestly at temples and sacred monuments.</li>
                  <li>Ask local craftspeople before filming their workshops.</li>
                  <li>Support heritage by buying directly from licensed artisans.</li>
                </>
              )}
            </ul>
          </div>
        </aside>

        {/* CENTER COLUMN: Main Content Feed */}
        <main className="explorer-feed">
          {searchMode === 'ai' ? (
            <div className="feed-grid">
              {filteredItems.length > 0 ? (
                filteredItems.map((item, idx) => (
                  <div key={idx} className="feed-item">
                    <DiscoveryCard 
                      item={item} 
                      type={item.type}
                      onSelectStory={onSelectStory}
                      onFocusMap={handleFocusMap}
                    />
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <Compass size={48} className="empty-icon" />
                  <h4>No items match your filter</h4>
                  <p>Try switching to "All recommendations" or choosing a different filter.</p>
                </div>
              )}
            </div>
          ) : (
            // Google Web Search Mode results
            <div className="web-search-results">
              {isWebLoading ? (
                <div className="shimmer-container">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="shimmer-web-result card">
                      <div className="shimmer line title"></div>
                      <div className="shimmer line url"></div>
                      <div className="shimmer line snippet"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="results-list">
                  <div className="web-results-notice">
                    <Search size={16} />
                    Showing web results for "{destination}" — click any result to explore
                  </div>
                  {webResults.map((result, idx) => (
                    <article key={idx} className="web-result-card card">
                      <div className="web-result-header">
                        <h3>
                          <a href={result.url} target="_blank" rel="noopener noreferrer">
                            {result.title}
                          </a>
                        </h3>
                        {result.source && (
                          <span className="web-source-badge">{result.source}</span>
                        )}
                      </div>
                      <a href={result.url} className="web-link" target="_blank" rel="noopener noreferrer">
                        {result.url?.length > 80 ? result.url.substring(0, 80) + '...' : result.url}
                      </a>
                      <p>{result.snippet || 'Click to explore this travel resource.'}</p>
                    </article>
                  ))}
                  {webResults.length === 0 && (
                    <div className="empty-state">
                      <Search size={48} className="empty-icon" />
                      <h4>No web results found</h4>
                      <p>Try switching to AI Search mode for AI-powered recommendations.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* RIGHT COLUMN: Maps Panel */}
        <section className="map-panel-wrapper">
          <div className="map-card card">
            <div className="map-header">
              <MapPin size={18} className="map-icon" />
              <h3>Interactive Heritage Map</h3>
            </div>
            
            {/* Map Display */}
            {googleMapsApiKey && mapsLoaded ? (
              <div ref={mapRef} className="simulated-map real-map"></div>
            ) : (
              /* High-fidelity interactive simulated map fallback */
              <div className="simulated-map interactive-simulated-map">
                <div className="map-grid-lines"></div>
                <div className="heatmap-circle layer-1"></div>
                <div className="heatmap-circle layer-2"></div>
                
                {/* Compass & Overlay */}
                <div className="map-compass">N</div>
                <div className="map-overlay">
                  <span>LAT: {coordinates?.lat?.toFixed(4) || '35.0116'}</span>
                  <span>LNG: {coordinates?.lng?.toFixed(4) || '135.7681'}</span>
                </div>

                {/* Render Interactive Pins */}
                {filteredItems.map((item, idx) => {
                  const baseLat = coordinates?.lat || 35.0116;
                  const baseLng = coordinates?.lng || 135.7681;
                  const angle = idx * (2 * Math.PI / 8) + (idx * 0.1);
                  const radius = 0.008 + (idx * 0.001);
                  const itemLat = item.location?.lat || baseLat + Math.sin(angle) * radius;
                  const itemLng = item.location?.lng || baseLng + Math.cos(angle) * radius;
                  
                  // Map coordinates to percentage position (bounds approx +/- 0.02 degrees)
                  const dLat = itemLat - baseLat;
                  const dLng = itemLng - baseLng;
                  
                  const top = Math.max(10, Math.min(90, 50 - (dLat / 0.02) * 40));
                  const left = Math.max(10, Math.min(90, 50 + (dLng / 0.02) * 40));
                  
                  const isActive = selectedPlaceName === item.name;
                  
                  return (
                    <button
                      key={idx}
                      className={`map-pin-marker ${item.type} ${isActive ? 'active' : ''}`}
                      style={{ top: `${top}%`, left: `${left}%` }}
                      onClick={() => {
                        setSelectedPlaceName(item.name);
                        setMapZoomed(true);
                      }}
                      title={item.name}
                    >
                      <MapPin size={24} />
                      <span className="pin-tooltip">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedPlaceName ? (
              <div className="selected-pin-details fade-in">
                <h4>🎯 Selected Monument</h4>
                <p><strong>{selectedPlaceName}</strong> is highlighted. Map focus shifted to local quadrant.</p>
                <button className="btn btn-secondary btn-card-action" onClick={() => onSelectStory(selectedPlaceName)}>
                  Generate Story
                </button>
              </div>
            ) : (
              <div className="map-help-text">
                Click a pin on the map or click "Locate" on a card to inspect local heritage coordinates.
              </div>
            )}
          </div>
        </section>
      </div>

      <style>{`
        .explorer-page {
          padding-top: 40px;
          padding-bottom: 96px;
        }
        .explorer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 24px;
          margin-bottom: 32px;
          gap: 24px;
        }
        .explorer-header h2 {
          font-size: 2rem;
          font-weight: 700;
        }
        .source-info {
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin-top: 4px;
        }
        .source-info strong {
          color: var(--accent-primary);
        }
        .search-mode-toggle-container {
          display: flex;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          padding: 4px;
          border-radius: var(--radius-md);
        }
        .mode-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          border: none;
          background: none;
          color: var(--text-secondary);
          padding: 8px 16px;
          border-radius: var(--radius-sm);
          font-family: var(--font-display);
          font-weight: 600;
          font-size: 0.85rem;
          cursor: pointer;
          transition: all var(--duration-fast);
        }
        .mode-btn.active {
          background-color: var(--surface-tertiary);
          color: var(--accent-primary);
        }
        .explorer-content-layout {
          display: grid;
          grid-template-columns: 240px 1fr 340px;
          gap: 32px;
          align-items: start;
        }
        @media (max-width: 1200px) {
          .explorer-content-layout {
            grid-template-columns: 200px 1fr;
          }
          .map-panel-wrapper {
            grid-column: span 2;
          }
        }
        @media (max-width: 768px) {
          .explorer-content-layout {
            grid-template-columns: 1fr;
          }
          .explorer-filters-panel {
            display: none;
          }
          .map-panel-wrapper {
            grid-column: span 1;
          }
          .explorer-header {
            flex-direction: column;
            align-items: flex-start;
          }
        }
        .explorer-filters-panel {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .filter-header {
          display: flex;
          align-items: center;
          gap: 10px;
          color: var(--text-primary);
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 12px;
        }
        .filter-header h3 {
          font-size: 1.1rem;
        }
        .filter-options {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .filter-btn {
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          color: var(--text-secondary);
          text-align: left;
          padding: 12px 16px;
          border-radius: var(--radius-md);
          font-family: var(--font-body);
          font-size: 0.9rem;
          cursor: pointer;
          transition: all var(--duration-fast);
        }
        .filter-btn:hover {
          border-color: var(--accent-primary);
          color: var(--text-primary);
          background-color: var(--surface-hover);
        }
        .filter-btn.active {
          background-color: var(--surface-tertiary);
          border-color: var(--accent-primary);
          color: var(--accent-primary);
          font-weight: 600;
        }
        .culture-tips-card h4 {
          color: var(--accent-primary);
          font-size: 0.95rem;
          margin-bottom: 10px;
        }
        .culture-tips-card ul {
          padding-left: 16px;
          font-size: 0.8rem;
          color: var(--text-secondary);
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .explorer-feed {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .feed-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
        }
        @media (min-width: 992px) {
          .feed-grid {
            grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          }
        }
        .empty-state {
          text-align: center;
          padding: 64px 24px;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-lg);
        }
        .empty-icon {
          color: var(--text-secondary);
          margin-bottom: 16px;
        }
        .empty-state h4 {
          font-size: 1.2rem;
          margin-bottom: 8px;
        }
        .empty-state p {
          color: var(--text-secondary);
          font-size: 0.9rem;
        }
        .map-card {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .map-header {
          display: flex;
          align-items: center;
          gap: 10px;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 12px;
        }
        .map-header h3 {
          font-size: 1.1rem;
        }
        .map-icon {
          color: var(--accent-primary);
        }
        .simulated-map {
          height: 320px;
          background-color: #F2ECE0;
          border: 1px solid var(--border-color);
          border-radius: var(--radius-md);
          position: relative;
          overflow: hidden;
        }
        .map-grid-lines {
          position: absolute;
          inset: 0;
          background-image: 
            linear-gradient(rgba(180, 170, 150, 0.25) 1px, transparent 1px),
            linear-gradient(90deg, rgba(180, 170, 150, 0.25) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        .heatmap-circle {
          position: absolute;
          border-radius: 50%;
          filter: blur(24px);
        }
        .heatmap-circle.layer-1 {
          width: 140px;
          height: 140px;
          background-color: rgba(217, 119, 6, 0.08);
          top: 30%;
          left: 40%;
        }
        .heatmap-circle.layer-2 {
          width: 90px;
          height: 90px;
          background-color: rgba(194, 65, 12, 0.08);
          top: 45%;
          left: 45%;
        }
        .map-pin-marker {
          position: absolute;
          background: none;
          border: none;
          color: var(--accent-primary);
          cursor: pointer;
          transition: transform var(--duration-fast);
          transform: translate(-50%, -100%);
          z-index: 2;
        }
        .map-pin-marker.gem {
          color: var(--accent-secondary);
        }
        .map-pin-marker.place {
          color: var(--accent-tertiary);
        }
        .map-pin-marker:hover {
          transform: translate(-50%, -100%) scale(1.2);
          z-index: 5;
        }
        .map-pin-marker.active {
          color: var(--accent-success);
          transform: translate(-50%, -100%) scale(1.25);
          filter: drop-shadow(0 0 8px var(--accent-success));
          z-index: 10;
        }
        .pin-tooltip {
          display: none;
          position: absolute;
          bottom: 110%;
          left: 50%;
          transform: translateX(-50%);
          background-color: var(--surface-primary);
          color: var(--text-primary);
          padding: 4px 8px;
          border-radius: 4px;
          border: 1px solid var(--border-color);
          font-size: 0.7rem;
          white-space: nowrap;
          box-shadow: var(--shadow-card);
        }
        .map-pin-marker:hover .pin-tooltip {
          display: block;
        }
        .map-compass {
          position: absolute;
          top: 16px;
          right: 16px;
          width: 32px;
          height: 32px;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: bold;
          color: var(--text-secondary);
        }
        .map-overlay {
          position: absolute;
          bottom: 12px;
          left: 12px;
          background-color: rgba(250, 246, 240, 0.85);
          border: 1px solid var(--border-color);
          padding: 4px 8px;
          border-radius: 4px;
          display: flex;
          gap: 12px;
          font-family: monospace;
          font-size: 0.7rem;
          color: var(--text-secondary);
        }
        .selected-pin-details {
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          padding: 16px;
          border-radius: var(--radius-md);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .selected-pin-details h4 {
          font-size: 0.95rem;
          color: var(--accent-success);
        }
        .selected-pin-details p {
          font-size: 0.8rem;
          color: var(--text-secondary);
          line-height: 1.4;
        }
        .map-help-text {
          font-size: 0.8rem;
          color: var(--text-secondary);
          line-height: 1.4;
          text-align: center;
          padding: 10px 0;
        }
        .web-search-results {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .web-results-notice {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.85rem;
          color: var(--text-secondary);
          background-color: var(--surface-secondary);
          padding: 12px 16px;
          border-radius: var(--radius-md);
          border-left: 3px solid var(--accent-tertiary);
        }
        .web-result-card {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          text-align: left;
        }
        .web-result-card h3 {
          font-size: 1.15rem;
        }
        .web-link {
          font-size: 0.75rem;
          color: var(--accent-tertiary);
          word-break: break-all;
        }
        .web-result-card p {
          font-size: 0.9rem;
          color: var(--text-secondary);
        }
        .shimmer-web-result {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .shimmer.line {
          height: 12px;
        }
        .shimmer.line.title {
          width: 70%;
          height: 16px;
        }
        .shimmer.line.url {
          width: 40%;
        }
        .shimmer.line.snippet {
          width: 95%;
          height: 24px;
        }
        .embed-map-container {
          padding: 0;
          overflow: hidden;
        }
        .embed-map-iframe {
          width: 100%;
          height: 100%;
          border: none;
          border-radius: var(--radius-md);
        }
        .web-result-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .web-source-badge {
          flex-shrink: 0;
          font-size: 0.7rem;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 12px;
          background-color: var(--surface-tertiary);
          color: var(--accent-primary);
          border: 1px solid var(--border-color);
          text-transform: capitalize;
          white-space: nowrap;
        }
        .web-result-card:hover {
          transform: translateY(-2px);
        }
      `}</style>
    </div>
  );
}
