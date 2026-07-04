import React, { useState } from 'react';
import { Compass, BookOpen, MessageSquare, Calendar, Globe, Menu, X } from 'lucide-react';

export default function Navbar({ currentPage, setCurrentPage, destination }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'explorer', label: 'Explore', icon: Compass },
    { id: 'storyteller', label: 'Stories', icon: BookOpen },
    { id: 'experiences', label: 'Experiences', icon: MessageSquare },
    { id: 'events', label: 'Events', icon: Calendar },
  ];

  const handleNavClick = (pageId) => {
    setCurrentPage(pageId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="navbar-container">
      <div className="navbar container">
        {/* Brand Logo */}
        <div className="logo" onClick={() => handleNavClick('landing')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && handleNavClick('landing')}>
          <Globe className="logo-icon" />
          <span>Wander<span>Soul</span></span>
        </div>

        {/* Current Destination Indicator */}
        {destination && currentPage !== 'landing' && (
          <div className="destination-badge">
            <span className="dot"></span>
            {destination}
          </div>
        )}

        {/* Desktop Nav */}
        <nav className="desktop-nav" aria-label="Main Navigation">
          {destination ? (
            navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`nav-link ${currentPage === item.id ? 'active' : ''}`}
                  aria-current={currentPage === item.id ? 'page' : undefined}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })
          ) : (
            <span className="nav-tip">Search for a destination to begin</span>
          )}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          className="mobile-toggle btn-icon"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close Menu' : 'Open Menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav className="mobile-nav fade-in" aria-label="Mobile Navigation">
          {destination ? (
            navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`mobile-nav-link ${currentPage === item.id ? 'active' : ''}`}
                >
                  <Icon size={20} />
                  {item.label}
                </button>
              );
            })
          ) : (
            <div className="mobile-nav-tip">Search for a destination to unlock travel experiences</div>
          )}
        </nav>
      )}

      {/* CSS styling for Navbar directly injected into variables or styled here */}
      <style>{`
        .navbar-container {
          background-color: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(230, 220, 208, 0.6);
          position: sticky;
          top: 0;
          z-index: 100;
        }
        .navbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 72px;
        }
        .logo {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          font-family: var(--font-display);
          font-size: 1.5rem;
          font-weight: 700;
          user-select: none;
        }
        .logo-icon {
          color: var(--accent-primary);
          stroke-width: 2.5px;
        }
        .logo span span {
          color: var(--accent-primary);
        }
        .destination-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          padding: 6px 14px;
          border-radius: 20px;
          font-size: 0.85rem;
          font-weight: 600;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          color: var(--text-accent);
        }
        .destination-badge .dot {
          width: 8px;
          height: 8px;
          background-color: var(--accent-success);
          border-radius: 50%;
          box-shadow: 0 0 8px var(--accent-success);
        }
        .desktop-nav {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .nav-link {
          background: none;
          border: none;
          color: var(--text-secondary);
          padding: 8px 16px;
          border-radius: var(--radius-sm);
          font-family: var(--font-display);
          font-weight: 500;
          font-size: 0.95rem;
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          transition: all var(--duration-fast) var(--ease-out);
        }
        .nav-link:hover {
          color: var(--text-primary);
          background-color: var(--surface-tertiary);
        }
        .nav-link.active {
          color: var(--accent-primary);
          background-color: var(--surface-tertiary);
          border-bottom: 2px solid var(--accent-primary);
          border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        }
        .nav-tip {
          font-size: 0.85rem;
          color: var(--text-secondary);
          font-style: italic;
        }
        .mobile-toggle {
          display: none;
        }
        .mobile-nav {
          display: none;
          flex-direction: column;
          background-color: var(--surface-secondary);
          border-bottom: 1px solid var(--border-color);
          padding: 16px;
          gap: 8px;
        }
        .mobile-nav-link {
          background: none;
          border: none;
          color: var(--text-secondary);
          padding: 12px 16px;
          border-radius: var(--radius-md);
          font-family: var(--font-display);
          font-weight: 500;
          font-size: 1rem;
          display: flex;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          width: 100%;
          text-align: left;
          transition: all var(--duration-fast) var(--ease-out);
        }
        .mobile-nav-link:hover {
          background-color: var(--surface-tertiary);
          color: var(--text-primary);
        }
        .mobile-nav-link.active {
          background-color: var(--surface-tertiary);
          color: var(--accent-primary);
          border-left: 4px solid var(--accent-primary);
        }
        .mobile-nav-tip {
          padding: 12px;
          font-size: 0.9rem;
          color: var(--text-secondary);
          text-align: center;
        }

        @media (max-width: 768px) {
          .desktop-nav {
            display: none;
          }
          .mobile-toggle {
            display: flex;
          }
          .mobile-nav {
            display: flex;
          }
        }
      `}</style>
    </header>
  );
}
