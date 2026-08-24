import React, { useState } from 'react';
import { Base10Station, PlaceValueStation, SentenceStation } from '../simulations/Stations';

export const SimulatePhase = ({ onComplete }) => {
  const [station, setStation] = useState(0);

  const stations = [
    { id: 0, label: 'Section A', title: 'Block Tower', icon: '🔢' },
    { id: 1, label: 'Section B', title: 'Place Value', icon: '🏢' },
    { id: 2, label: 'Section C', title: 'Sentence Build', icon: '📏' }
  ];

  const handleStationComplete = () => {
    if (station < 2) {
      setStation(prev => prev + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="phase-container simulate-phase">
      <div className="simulate-header" style={{ textAlign: 'center', marginBottom: '30px', width: '100%' }}>
        <h2 style={{ color: '#FFC107', fontSize: '36px', fontFamily: "'Fredoka One', cursive", marginBottom: '8px' }}>
          🧪 Simulate
        </h2>
        <p style={{ opacity: 0.85, fontSize: '20px', marginBottom: '20px' }}>
          Explore and discover — select any section below!
        </p>

        {/* Unlocked Clickable Section Tabs */}
        <div className="section-tabs-container">
          {stations.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`section-tab-btn ${station === st.id ? 'active' : ''}`}
              onClick={() => setStation(st.id)}
            >
              <span className="tab-icon">{st.icon}</span>
              <span className="tab-text">{st.label}: {st.title}</span>
            </button>
          ))}
        </div>
      </div>
      
      <div className="station-wrapper" style={{ width: '100%', minHeight: '400px' }}>
        {station === 0 && <Base10Station onComplete={handleStationComplete} />}
        {station === 1 && <PlaceValueStation onComplete={handleStationComplete} />}
        {station === 2 && <SentenceStation onComplete={handleStationComplete} />}
      </div>
    </div>
  );
};
