import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import ChatGuide from './components/ChatGuide';
import Landing from './pages/Landing';
import Explorer from './pages/Explorer';
import Storyteller from './pages/Storyteller';
import Experiences from './pages/Experiences';
import Events from './pages/Events';
import { Sparkles, Compass, AlertCircle, RefreshCw } from 'lucide-react';

export default function App() {
  const [currentPage, setCurrentPage] = useState('landing');
  const [destination, setDestination] = useState('');
  const [coordinates, setCoordinates] = useState(null);
  const [attractions, setAttractions] = useState([]);
  const [hiddenGems, setHiddenGems] = useState([]);
  const [realPlaces, setRealPlaces] = useState([]);
  const [citations, setCitations] = useState([]);
  const [source, setSource] = useState('');
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState('');
  
  const [activePlace, setActivePlace] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingDestination, setLoadingDestination] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    // Fetch configuration settings on startup
    fetch('/api/config')
      .then(res => res.json())
      .then(data => {
        if (data.googleMapsApiKey) {
          setGoogleMapsApiKey(data.googleMapsApiKey);
        }
      })
      .catch(err => console.error('[App]: Error fetching client configs:', err));
  }, []);


  // Core API call to discover a destination
  const handleSearch = async (searchQuery) => {
    if (!searchQuery.trim()) return;
    
    setLoadingDestination(searchQuery.trim());
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: searchQuery.trim() })
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: Failed to retrieve destination data`);
      }

      const data = await response.json();
      
      setDestination(data.destination);
      setCoordinates(data.coordinates);
      setAttractions(data.attractions || []);
      setHiddenGems(data.hiddenGems || []);
      setRealPlaces(data.realPlaces || []);
      setCitations(data.citations || []);
      setSource(data.source || 'AI Discovery Platform');

      // Default place for the storyteller is the destination itself
      setActivePlace(data.destination);

      // Switch to the main Explorer layout
      setCurrentPage('explorer');
    } catch (err) {
      console.error('Search error:', err);
      setError(err.message || 'An unexpected error occurred during exploration.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectStory = (placeName) => {
    setActivePlace(placeName);
    setCurrentPage('storyteller');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'landing':
        return <Landing onSearch={handleSearch} isLoading={isLoading} />;
      case 'explorer':
        return (
          <Explorer
            destination={destination}
            coordinates={coordinates}
            attractions={attractions}
            hiddenGems={hiddenGems}
            realPlaces={realPlaces}
            citations={citations}
            source={source}
            onSelectStory={handleSelectStory}
            onTriggerSearch={handleSearch}
            isLoading={isLoading}
            googleMapsApiKey={googleMapsApiKey}
          />
        );
      case 'storyteller':
        return (
          <Storyteller
            destination={destination}
            initialPlace={activePlace}
          />
        );
      case 'experiences':
        return <Experiences destination={destination} />;
      case 'events':
        return <Events destination={destination} />;
      default:
        return <Landing onSearch={handleSearch} isLoading={isLoading} />;
    }
  };

  return (
    <div className="app-shell">
      {/* Navbar header */}
      <Navbar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage} 
        destination={destination} 
      />

      {/* Global Error Banner */}
      {error && (
        <div className="error-banner container">
          <div className="error-card card">
            <AlertCircle className="error-icon" />
            <div className="error-details">
              <h4>Discovery Interrupted</h4>
              <p>{error}</p>
            </div>
            <button className="btn btn-secondary" onClick={() => setError(null)}>Dismiss</button>
          </div>
        </div>
      )}

      {/* Loading Overlay (only for initial search on landing) */}
      {isLoading && currentPage === 'landing' && (
        <div className="loading-overlay">
          <div className="loading-dialog card">
            <RefreshCw className="animate-spin-large" size={48} />
            <h3>Charting Your Journey</h3>
            <p>Gathering cultural heritage, geocodes, and real traveler insights for "{loadingDestination || 'your destination'}"...</p>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="app-content-wrapper">
        {renderPage()}
      </div>

      {/* Floating Cultural Chat Guide */}
      <ChatGuide destination={destination} />

      <style>{`
        .app-shell {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background-color: var(--surface-primary);
        }
        .app-content-wrapper {
          flex: 1;
        }
        .error-banner {
          margin-top: 24px;
        }
        .error-card {
          background-color: #241012;
          border: 1px solid #5c2024;
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 16px 24px;
        }
        .error-icon {
          color: #f87171;
          flex-shrink: 0;
        }
        .error-details {
          flex: 1;
        }
        .error-details h4 {
          color: #f87171;
          font-size: 1rem;
          margin-bottom: 4px;
        }
        .error-details p {
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
        .loading-overlay {
          position: fixed;
          inset: 0;
          background-color: rgba(10, 10, 12, 0.9);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }
        .loading-dialog {
          max-width: 440px;
          width: 100%;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          padding: 40px 32px;
          background-color: var(--surface-secondary);
        }
        .loading-dialog h3 {
          font-size: 1.35rem;
          font-weight: 700;
        }
        .loading-dialog p {
          color: var(--text-secondary);
          font-size: 0.9rem;
          line-height: 1.5;
        }
        .animate-spin-large {
          animation: spin 1.5s linear infinite;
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
