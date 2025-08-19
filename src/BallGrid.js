import React, { useState, useEffect, useRef } from 'react';

// === Utility ===
const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

function floodFrom(grid, startR, startC) {
  const rows = grid.length;
  if (!rows) return { ids: [], cells: [] };
  const cols = grid[0].length;
  const startCell = grid[startR][startC];
  if (!startCell) return { ids: [], cells: [] };
  const target = startCell.color;

  const seen = new Set();
  const ids = [], cells = [];
  const key = (r,c)=>`${r},${c}`;
  const stack = [[startR,startC]];

  while (stack.length) {
    const [r,c] = stack.pop();
    const k = key(r,c);
    if (seen.has(k)) continue;
    seen.add(k);

    const cell = grid[r][c];
    if (!cell || cell.color !== target) continue;

    ids.push(cell.id);
    cells.push([r,c]);

    for (let i=0;i<4;i++){
      const nr=r+dirs[i][0], nc=c+dirs[i][1];
      if (nr>=0 && nr<rows && nc>=0 && nc<cols) {
        const neigh = grid[nr][nc];
        if (neigh && neigh.color===target && !seen.has(key(nr,nc))) {
          stack.push([nr,nc]);
        }
      }
    }
  }
  return { ids, cells };
}

function hasAnyMove(grid){
  const R=grid.length; if(!R) return false;
  const C=grid[0].length;
  for(let r=0;r<R;r++){
    for(let c=0;c<C;c++){
      const cell=grid[r][c]; if(!cell) continue;
      const color=cell.color;
      if (c+1<C){ const right=grid[r][c+1]; if(right && right.color===color) return true; }
      if (r+1<R){ const down =grid[r+1][c]; if(down  && down.color===color) return true; }
    }
  }
  return false;
}

const BallGrid = ({ initialRows = 13, initialCols = 25 }) => {
  const colors = ['#FF8BAB','#45B7D1','#FFD15B','#FB5657','#3A66FF','#00D640']; //'#8338EC',

  const [grid, setGrid] = useState([]);
  const [rows, setRows] = useState(initialRows);
  const [cols, setCols] = useState(initialCols);
  const [highlighted, setHighlighted] = useState(() => new Set());
  const [exploding, setExploding] = useState(() => new Set());
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [favColor, setFavColor] = useState(null);

  const gridRef = useRef([]);
  const posRef  = useRef(new Map()); // id -> {r,c}
  const nextIdRef = useRef(0);
  const fileInputRef = useRef(null);

  const pickColor = (palette, fav) => {
    if (!fav) return palette[(Math.random()*palette.length)|0];
    // light bias (25% favored)
    if (Math.random() < 0.12) return fav;
    return palette[(Math.random()*palette.length)|0];
  };

  const buildRandomGrid = (R, C, fav) => {
    const g = new Array(R);
    const pos = new Map();
    let id = 0;
    for (let r=0;r<R;r++){
      g[r]=new Array(C);
      for (let c=0;c<C;c++){
        const color = pickColor(colors, fav);
        const cell = { id: id++, color };
        g[r][c]=cell;
        pos.set(cell.id, { r, c });
      }
    }
    nextIdRef.current = id;
    posRef.current = pos;
    return g;
  };

  // Apply a setup object: { rows, cols, favColor?, cells: string|null [][] }
  const applySetup = (setup) => {
    const R = setup.rows, C = setup.cols;
    const g = new Array(R);
    const pos = new Map();
    let id = 0;
    for (let r=0;r<R;r++){
      g[r]=new Array(C);
      for (let c=0;c<C;c++){
        const color = setup.cells[r][c]; // hex or null
        if (color) {
          const cell = { id: id++, color };
          g[r][c] = cell;
          pos.set(cell.id, { r, c });
        } else {
          g[r][c] = null;
        }
      }
    }
    nextIdRef.current = id;
    posRef.current = pos;
    gridRef.current = g;
    setGrid(g);
    setRows(R);
    setCols(C);
    setFavColor(setup.favColor ?? null);
    setScore(0);
    setGameOver(!hasAnyMove(g));
    setHighlighted(new Set());
    setExploding(new Set());
  };

  const resetGame = () => {
    const chosenFav = colors[(Math.random()*colors.length)|0];
    setFavColor(chosenFav);
    const g = buildRandomGrid(initialRows, initialCols, chosenFav);
    gridRef.current = g;
    setGrid(g);
    setRows(initialRows);
    setCols(initialCols);
    setScore(0);
    setGameOver(false);
    setHighlighted(new Set());
    setExploding(new Set());
  };

  useEffect(() => { resetGame(); }, []);

  const handleMouseEnter = (ballId) => {
    if (gameOver) return;
    const p = posRef.current.get(ballId);
    if (!p) { setHighlighted(new Set()); return; }
    const { ids } = floodFrom(gridRef.current, p.r, p.c);
    setHighlighted(new Set(ids));
  };
  const handleMouseLeave = () => setHighlighted(new Set());

  const applyGravityAndStackLeft = (g) => {
    const R=g.length, C=g[0].length;

    // gravity per column
    for (let c=0;c<C;c++){
      let write=R-1;
      for (let r=R-1;r>=0;r--){
        const cell=g[r][c];
        if (cell){
          if (write!==r){
            g[write][c]=cell; g[r][c]=null;
            posRef.current.set(cell.id,{r:write,c});
          }
          write--;
        }
      }
      for (let r=write;r>=0;r--) g[r][c]=null;
    }

    // compact columns to the left
    let writeC=0;
    for (let c=0;c<C;c++){
      let empty=true;
      for (let r=0;r<R;r++){ if (g[r][c]) { empty=false; break; } }
      if (!empty){
        if (writeC!==c){
          for (let r=0;r<R;r++){
            const cell=g[r][c];
            g[r][writeC]=cell;
            g[r][c]=null;
            if (cell) posRef.current.set(cell.id,{r,c:writeC});
          }
        }
        writeC++;
      }
    }
  };

  const handleClick = (ballId) => {
    if (gameOver) return;
    const p = posRef.current.get(ballId);
    if (!p) return;

    const { ids, cells } = floodFrom(gridRef.current, p.r, p.c);
    if (ids.length < 2) return;

    setScore(prev => prev + ids.length * ids.length);
    setExploding(new Set(ids));
    setHighlighted(new Set());

    setTimeout(() => {
      const g = gridRef.current.map(row => row.slice());
      for (const [r,c] of cells){
        const cell = g[r][c];
        if (cell){
          g[r][c]=null;
          posRef.current.delete(cell.id);
        }
      }
      applyGravityAndStackLeft(g);

      gridRef.current = g;
      setGrid(g);
      setExploding(new Set());
      setGameOver(!hasAnyMove(g));
    }, 120);
  };

  // --- Export / Import ---

  const exportCurrentSetup = () => {
    // Serialize current grid (use current state; do this right after Reset if you want the *initial* setup)
    const R = rows, C = cols;
    const cells = Array.from({length:R}, (_,r)=>
      Array.from({length:C}, (_,c)=> gridRef.current[r][c]?.color ?? null)
    );
    const setup = { rows:R, cols:C, favColor, cells };
    const blob = new Blob([JSON.stringify(setup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const ts = new Date().toISOString().replace(/[:.]/g,'-');
    a.download = `ballgrid-setup-${R}x${C}-${ts}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const importSetupFromFile = async (file) => {
    try {
      const text = await file.text();
      const setup = JSON.parse(text);
      // basic validation
      if (!setup || !Array.isArray(setup.cells) || typeof setup.rows!=='number' || typeof setup.cols!=='number'){
        alert('Invalid setup file.');
        return;
      }
      if (setup.cells.length !== setup.rows || setup.cells[0].length !== setup.cols){
        alert('Setup dimensions mismatch.');
        return;
      }
      applySetup(setup);
    } catch (e) {
      console.error(e);
      alert('Failed to import setup.');
    }
  };

  const onClickImport = () => fileInputRef.current?.click();
  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) importSetupFromFile(file);
    // reset input so the same file can be chosen again
    e.target.value = '';
  };

  return (
    <div className="game-container">
      <div className="game-header" style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12 }}>
        <h1>Ball Explosion Game</h1>
        <div className="score-container" style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div className="score">Score: {score}</div>
          {favColor && (
            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
              <span style={{ fontSize:12, opacity:0.8 }}>Fav:</span>
              <div style={{ width:16, height:16, borderRadius:'50%', background:favColor, border:'1px solid rgba(0,0,0,.3)' }} />
            </div>
          )}
          <button className="reset-button" onClick={resetGame}>Reset</button>
          <button onClick={exportCurrentSetup}>Export setup</button>
          <button onClick={onClickImport}>Import setup</button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display:'none' }}
            onChange={onFileChange}
          />
        </div>
      </div>

      {gameOver && (
        <div className="game-over">
          <h2>Game Over!</h2>
          <p>Final Score: {score}</p>
          <button className="reset-button" onClick={resetGame}>Play Again</button>
        </div>
      )}

      <div
        className="grid-container"
        style={{
          display:'grid',
          gridTemplateColumns:`repeat(${cols}, 30px)`,
          gap:0,
          maxWidth:`${cols*31}px`,
          margin:'0 auto',
          padding:'10px',
          backgroundColor:'rgba(255,255,255,0.05)',
          borderRadius:'10px'
        }}
      >
        {grid.map((row,r)=>
          row.map((cell,c)=>{
            if (!cell) return <div key={`empty-${r}-${c}`} style={{ width:30, height:30 }} />;
            const isExploding = exploding.has(cell.id);
            const isHi = highlighted.size > 1 && highlighted.has(cell.id);
            return (
              <div
                key={cell.id}
                className="ball"
                style={{
                  width:20, height:20, borderRadius:'50%',
                  backgroundColor:cell.color,
                  boxShadow: isHi
                    ? '0 0 5px 3px rgba(255,255,255,0.4), inset 0 0 3px rgba(255,255,255,0.5)'
                    : '0 2px 4px rgba(0,0,0,0.5)',
                  opacity: isExploding ? 0 : (highlighted.size > 1 && !isHi ? 0.95 : 1),
                  transform: isExploding ? 'scale(1.25)' : 'scale(1)',
                  transition:'transform 0.1s ease, opacity 0.1s ease, box-shadow 0.1s ease',
                  cursor: gameOver ? 'default' : 'pointer',
                  border:'5px solid rgba(0,0,0,0.1)',
                  zIndex: isExploding ? 10 : 1
                }}
                onMouseEnter={() => handleMouseEnter(cell.id)}
                onMouseLeave={handleMouseLeave}
                onClick={() => handleClick(cell.id)}
              />
            );
          })
        )}
      </div>

      <div className="instructions">
        <p>Click 2+ connected balls of the same color. Score = N². Game ends when no moves remain.</p>
        <p>You can export/import setups to build a curated pack.</p>
      </div>
    </div>
  );
};

export default BallGrid;
