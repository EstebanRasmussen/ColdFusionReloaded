import React, { useState } from 'react';
import BallGrid from './BallGrid';
import './App.css';

function App() {
  const [resetKey, setResetKey] = useState(0);

  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFBE0B',
    '#FB5607', '#8338EC', '#3A86FF', '#06D6A0'
  ];

  const resetGrid = () => {
    setResetKey(prevKey => prevKey + 1);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Dense Ball Grid</h1>
        <p>20×30 grid with no spacing between balls</p>

        <BallGrid key={resetKey} rows={20} cols={30} />

        <div className="info-container">
          <p className="domain-info">
            Hover over a ball to highlight its connected domain
          </p>
          <button className="reset-button" onClick={resetGrid}>
            Reset Grid
          </button>
        </div>

        <div className="color-legend">
          {colors.map((color, index) => (
            <div
              key={index}
              className="color-sample"
              style={{ backgroundColor: color }}
              title={`Color ${index + 1}`}
            />
          ))}
        </div>
      </header>
    </div>
  );
}

export default App;