import React from 'react';
import SearchBar from '../components/SearchBar';
import { Compass, BookOpen, MessageSquare, Calendar, ShieldCheck, HelpCircle } from 'lucide-react';

export default function Landing({ onSearch, isLoading }) {
  const features = [
    {
      icon: Compass,
      title: 'Cultural Explorer',
      desc: 'Discover top heritage monuments, sacred temples, and historic districts verified with Place details.',
      badge: 'GCP Places API'
    },
    {
      icon: BookOpen,
      title: 'Immersive Stories',
      desc: 'Unveil local myths, culinary history, artistic traditions, and historical epochs through AI storytelling.',
      badge: 'Gemini 2.5 Flash'
    },
    {
      icon: MessageSquare,
      title: 'Traveler Voices',
      desc: 'Gather authentic recommendations and reviews grounded in Reddit threads and Airbnb experiences.',
      badge: 'Google Search Grounding'
    },
    {
      icon: Calendar,
      title: 'Events & Festivals',
      desc: 'Never miss out on local celebrations, annual rituals, seasonal art showcases, and exhibitions.',
      badge: 'Grounded Live Info'
    }
  ];

  return (
    <div className="landing-page fade-in">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content container">
          <div className="badge-wrapper">
            <span className="hero-badge">✨ Next-Gen AI Travel Assistant</span>
          </div>
          <h1 className="hero-title">
            Discover the <span>Soul</span> of Every Destination
          </h1>
          <p className="hero-subtitle">
            Immerse yourself in history, engage with local heritage, and unlock authentic experiences curated by Gemini and real-time grounded search.
          </p>

          <div className="hero-search-container">
            <SearchBar onSearch={onSearch} isLoading={isLoading} />
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="features-section container">
        <h2 className="section-title">Engage with Local Culture</h2>
        <p className="section-subtitle">WanderSoul combines AI synthesis with real traveler insights to guide your next journey</p>
        
        <div className="features-grid">
          {features.map((feat, index) => {
            const Icon = feat.icon;
            return (
              <div key={index} className="feature-card">
                <div className="icon-wrapper">
                  <Icon size={24} className="feature-icon" />
                </div>
                <h3 className="feature-title">{feat.title}</h3>
                <p className="feature-desc">{feat.desc}</p>
                <div className="feature-badge-tag">{feat.badge}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Info Banner */}
      <section className="info-banner-section container">
        <div className="info-card">
          <div className="info-text">
            <h4>Respecting Local Communities</h4>
            <p>Every destination has its own unspoken rules. WanderSoul highlights cultural etiquette, photography rules, and sacred dress codes so you can travel respectfully.</p>
          </div>
          <div className="info-cta">
            <span className="label">Focusing on AA Accessibility & Security</span>
          </div>
        </div>
      </section>

      <style>{`
        .landing-page {
          display: flex;
          flex-direction: column;
          gap: 64px;
          padding-bottom: 96px;
        }
        .hero-section {
          background: radial-gradient(circle at 80% 20%, rgba(253, 186, 116, 0.15) 0%, transparent 60%), var(--gradient-hero);
          padding: 104px 0 88px;
          text-align: center;
          border-bottom: 1px solid var(--border-color);
          position: relative;
          overflow: hidden;
        }
        .hero-section::before {
          content: "";
          position: absolute;
          top: -200px;
          left: 50%;
          transform: translateX(-50%);
          width: 800px;
          height: 400px;
          background: radial-gradient(circle, rgba(217, 119, 6, 0.08) 0%, rgba(217, 119, 6, 0) 70%);
          z-index: 0;
          pointer-events: none;
        }
        .badge-wrapper {
          display: flex;
          justify-content: center;
          margin-bottom: 24px;
        }
        .hero-badge {
          background-color: #241408;
          border: 1px solid var(--accent-primary);
          color: var(--accent-primary);
          padding: 6px 16px;
          border-radius: 30px;
          font-family: var(--font-display);
          font-weight: 600;
          font-size: 0.85rem;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }
        .hero-title {
          font-size: 3.5rem;
          line-height: 1.15;
          max-width: 800px;
          margin: 0 auto 20px;
          font-weight: 800;
        }
        .hero-title span {
          background: var(--gradient-accent);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .hero-subtitle {
          font-size: 1.25rem;
          color: var(--text-secondary);
          max-width: 600px;
          margin: 0 auto 40px;
          line-height: 1.6;
        }
        .hero-search-container {
          margin-top: 24px;
          display: flex;
          justify-content: center;
        }
        .features-section {
          text-align: center;
        }
        .section-title {
          font-size: 2.25rem;
          font-weight: 700;
          margin-bottom: 12px;
        }
        .section-subtitle {
          color: var(--text-secondary);
          font-size: 1.1rem;
          max-width: 600px;
          margin: 0 auto 48px;
        }
        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 24px;
        }
        .feature-card {
          background-color: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(230, 220, 208, 0.6);
          border-radius: var(--radius-lg);
          padding: 32px 24px;
          text-align: left;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 16px;
          transition: all var(--duration-normal) var(--ease-out);
        }
        .feature-card:hover {
          transform: translateY(-6px) scale(1.01);
          border-color: var(--accent-primary);
          box-shadow: 0 16px 40px rgba(217, 119, 6, 0.08);
          background-color: rgba(255, 255, 255, 0.95);
        }
        .icon-wrapper {
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          width: 52px;
          height: 52px;
          border-radius: var(--radius-md);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .feature-icon {
          color: var(--accent-primary);
        }
        .feature-title {
          font-size: 1.2rem;
          font-weight: 600;
        }
        .feature-desc {
          font-size: 0.9rem;
          color: var(--text-secondary);
          line-height: 1.6;
          flex-grow: 1;
        }
        .feature-badge-tag {
          font-size: 0.75rem;
          background-color: var(--surface-tertiary);
          color: var(--text-secondary);
          padding: 4px 10px;
          border-radius: 12px;
          font-weight: 600;
          border: 1px solid var(--border-color);
        }
        .info-banner-section {
          margin-top: 32px;
        }
        .info-card {
          background: linear-gradient(135deg, #1C120C 0%, #15151D 100%);
          border: 1px solid #3d2d1d;
          border-radius: var(--radius-lg);
          padding: 40px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 32px;
          text-align: left;
          box-shadow: var(--shadow-card);
        }
        .info-text {
          flex: 1;
        }
        .info-text h4 {
          font-size: 1.35rem;
          font-weight: 700;
          color: var(--accent-primary);
          margin-bottom: 12px;
        }
        .info-text p {
          color: var(--text-secondary);
          font-size: 0.95rem;
          line-height: 1.6;
        }
        .info-cta {
          flex-shrink: 0;
        }
        .info-cta .label {
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          padding: 10px 20px;
          border-radius: 30px;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-primary);
        }

        @media (max-width: 900px) {
          .hero-title {
            font-size: 2.75rem;
          }
          .info-card {
            flex-direction: column;
            text-align: center;
            align-items: center;
            padding: 30px;
          }
        }
      `}</style>
    </div>
  );
}
