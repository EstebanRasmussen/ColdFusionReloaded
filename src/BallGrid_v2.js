import React, { useState, useEffect, useRef } from 'react';

// === Utility ===
const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

const CELL_SIZE = 30; // <> tienilo allineato al gridTemplateColumns
const OUTLINE_INSET = 2;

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

    const overlayRef = useRef(null);
  const colors = ['#FF8BAB','#45B7D1','#FFD15B','#FB3607','#3A66FF','#00D640']; //'#8338EC',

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
    if (Math.random() < 0.10) return fav;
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

  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;

    const cssW = cols * CELL_SIZE;
    const cssH = rows * CELL_SIZE;
    const dpr = window.devicePixelRatio || 1;

    // dimensioni HiDPI
    canvas.width = Math.max(1, Math.floor(cssW * dpr));
    canvas.height = Math.max(1, Math.floor(cssH * dpr));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (highlighted.size <= 1) return; // niente outline se 0/1

    // costruiamo una mask booleana rows×cols dei selezionati
    const mask = Array.from({ length: rows }, () => Array(cols).fill(false));
    highlighted.forEach((id) => {
      const p = posRef.current.get(id);
      if (p) mask[p.r][p.c] = true;
    });

    const s = CELL_SIZE - 2 * OUTLINE_INSET;

    // Path dei bordi tra ON (true) e OFF (false)
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!mask[r][c]) continue;
        const x = c * CELL_SIZE + OUTLINE_INSET;
        const y = r * CELL_SIZE + OUTLINE_INSET;

        // top
        if (!(r > 0 && mask[r - 1][c])) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + s, y);
        }
        // bottom
        if (!(r + 1 < rows && mask[r + 1][c])) {
          ctx.moveTo(x, y + s);
          ctx.lineTo(x + s, y + s);
        }
        // left
        if (!(c > 0 && mask[r][c - 1])) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + s);
        }
        // right
        if (!(c + 1 < cols && mask[r][c + 1])) {
          ctx.moveTo(x + s, y);
          ctx.lineTo(x + s, y + s);
        }
      }
    }

    // Glow esterno
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tratto interno più sottile per nitidezza
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [highlighted, rows, cols]); // usa posRef.current dentro senza metterlo in deps

  // === RENDER ===
  return (
    <div className="game-container">
      {/* header + pulsanti invariati */}

      {/* Shell estetica con padding e background */}
      <div
        className="grid-shell"
        style={{
          display: 'flex',
          justifyContent: 'center',
          borderRadius: '10px',
        }}
      >
        {/* Stage preciso alle dimensioni della griglia */}
        <div
          className="board"
          style={{
            position: 'relative',
            width: `${cols * CELL_SIZE}px`,
            height: `${rows * CELL_SIZE}px`
          }}
        >
          {/* Canvas overlay per il contorno */}
          <canvas
            ref={overlayRef}
            style={{ position: 'absolute', inset: 20, pointerEvents: 'none', zIndex: 2 }}
          />

          {/* La griglia vera e propria */}
          <div
            className="grid-container"
            style={{
              position: 'absolute',
              top: 0,
              left: 10,
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, ${CELL_SIZE}px)`,
              gap: 0
            }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                if (!cell) {
                  return <div key={`empty-${r}-${c}`} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
                }
                const isExploding = exploding.has(cell.id);
                const isHi = highlighted.size > 1 && highlighted.has(cell.id);

                return (
                  <div
                    key={cell.id}
                    className="ball"
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      backgroundColor: cell.color,
                      boxShadow: isHi
                        ? '0 0 1px 0 rgba(0,0,0,0.2)' // niente glow per singola palla: ci pensa il canvas
                        : '0 2px 4px rgba(0,0,0,0.3)',
                      opacity: isExploding ? 0 : (highlighted.size > 1 && !isHi ? 0.95 : 1),
                      transform: isExploding ? 'scale(1.25)' : 'scale(1)',
                      transition: 'transform 0.1s ease, opacity 0.1s ease, box-shadow 0.1s ease',
                      cursor: gameOver ? 'default' : 'pointer',
                      border: '5px solid rgba(0,0,0,0.1)',
                      zIndex: isExploding ? 1 : 1, // le palline stanno sotto il canvas (zIndex 2)
                      margin: (CELL_SIZE - 30) / 2 // centratura nella cella
                    }}
                    onMouseEnter={() => handleMouseEnter(cell.id)}
                    onMouseLeave={handleMouseLeave}
                    onClick={() => handleClick(cell.id)}
                  />
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* instructions invariati */}
    </div>
  );
};

export default BallGrid;
